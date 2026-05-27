'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'

const MOBILE_VISITOR_ID_STORAGE_KEY = 'bukae_analyze:mobile-visitor-id'
const MOBILE_VISIT_DATE_STORAGE_KEY = 'bukae_analyze:mobile-visit-date'
const KAKAO_SHARE_IMAGE_STORAGE_KEY = 'bukae_analyze:kakao-share-image-url'
const PRODUCTION_APP_ORIGIN = 'https://bukae.co.kr'
const KOREA_TIME_ZONE = 'Asia/Seoul'

type ShareState = 'idle' | 'sharing' | 'copied' | 'failed'
type ShareMethod = 'kakao_share'
type ShareImageSource = 'kakao_cache' | 'direct_url' | 'session_cache'

interface ShareResult {
  method: ShareMethod
  imageSource: ShareImageSource
  imageHost: string
  imageScrapeErrorMessage?: string
}

interface KakaoSdk {
  init: (key: string) => void
  isInitialized: () => boolean
  Share?: {
    sendDefault: (template: {
      objectType: 'feed'
      content: {
        title: string
        description: string
        imageUrl: string
        imageWidth?: number
        imageHeight?: number
        link: {
          mobileWebUrl: string
          webUrl: string
        }
      }
      buttons: Array<{
        title: string
        link: {
          mobileWebUrl: string
          webUrl: string
        }
      }>
    }) => void
    scrapImage?: (options: { imageUrl: string }) => Promise<{
      infos?: {
        original?: {
          url?: string
        }
      }
    }>
  }
}

declare global {
  interface Window {
    Kakao?: KakaoSdk
  }
}

function isMobileBrowser(): boolean {
  const userAgent = navigator.userAgent.toLowerCase()
  const hasMobileUserAgent = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/.test(userAgent)
  const hasSmallTouchViewport = window.matchMedia('(max-width: 767px) and (pointer: coarse)').matches
  const hasTouchOnlyViewport = navigator.maxTouchPoints > 1 && window.innerWidth < 820

  return hasMobileUserAgent || hasSmallTouchViewport || hasTouchOnlyViewport
}

function getShareUrl({
  handoffId,
  mobileVisitorId,
}: {
  handoffId: string
  mobileVisitorId: string
}): string {
  const url = new URL(`${window.location.pathname}${window.location.search}`, PRODUCTION_APP_ORIGIN)
  url.searchParams.set('handoffId', handoffId)
  url.searchParams.set('mobileVisitorId', mobileVisitorId)
  return url.toString()
}

function getAbsolutePublicUrl(path: string): string {
  return new URL(path, PRODUCTION_APP_ORIGIN).toString()
}

function getKoreanDateLabel(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOREA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function createVisitorId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function getOrCreateMobileVisitorId(): string {
  try {
    const storedVisitorId = window.localStorage.getItem(MOBILE_VISITOR_ID_STORAGE_KEY)
    if (storedVisitorId) return storedVisitorId

    const visitorId = createVisitorId()
    window.localStorage.setItem(MOBILE_VISITOR_ID_STORAGE_KEY, visitorId)
    return visitorId
  } catch {
    return createVisitorId()
  }
}

function shouldTrackDailyMobileVisit(visitDate: string): boolean {
  try {
    if (window.localStorage.getItem(MOBILE_VISIT_DATE_STORAGE_KEY) === visitDate) {
      return false
    }

    window.localStorage.setItem(MOBILE_VISIT_DATE_STORAGE_KEY, visitDate)
    return true
  } catch {
    return true
  }
}

function initializeKakaoSdk(): KakaoSdk | null {
  const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JAVASCRIPT_KEY
  const kakao = window.Kakao

  if (!kakaoKey || !kakao) return null

  if (!kakao.isInitialized()) {
    kakao.init(kakaoKey)
  }

  return kakao
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error

  try {
    return JSON.stringify(error)
  } catch {
    return 'Unknown share error'
  }
}

async function waitForKakaoSdk(): Promise<KakaoSdk | null> {
  const startedAt = Date.now()

  while (Date.now() - startedAt < 2000) {
    const kakao = initializeKakaoSdk()
    if (kakao?.Share) return kakao
    await new Promise((resolve) => window.setTimeout(resolve, 100))
  }

  return initializeKakaoSdk()
}

function getUrlHost(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return 'invalid_url'
  }
}

async function getKakaoShareImageUrl(
  kakao: KakaoSdk,
  imageUrl: string
): Promise<{
  imageUrl: string
  imageSource: ShareImageSource
  imageScrapeErrorMessage?: string
}> {
  const cacheKey = `${KAKAO_SHARE_IMAGE_STORAGE_KEY}:${imageUrl}`

  try {
    const cachedImageUrl = window.sessionStorage.getItem(cacheKey)
    if (cachedImageUrl) {
      return {
        imageUrl: cachedImageUrl,
        imageSource: 'session_cache',
      }
    }
  } catch {
    // Ignore storage failures and request a fresh Kakao image URL.
  }

  if (!kakao.Share?.scrapImage) {
    return {
      imageUrl,
      imageSource: 'direct_url',
      imageScrapeErrorMessage: 'Kakao.Share.scrapImage is not available',
    }
  }

  let kakaoImageUrl: string | undefined

  try {
    const response = await kakao.Share.scrapImage({ imageUrl })
    kakaoImageUrl = response.infos?.original?.url
  } catch (error) {
    const imageScrapeErrorMessage = getErrorMessage(error)
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[kakao share] image scrape failed:', error)
    }
    return {
      imageUrl,
      imageSource: 'direct_url',
      imageScrapeErrorMessage,
    }
  }

  if (!kakaoImageUrl) {
    return {
      imageUrl,
      imageSource: 'direct_url',
      imageScrapeErrorMessage: 'Kakao.Share.scrapImage returned no image URL',
    }
  }

  try {
    window.sessionStorage.setItem(cacheKey, kakaoImageUrl)
  } catch {
    // Ignore storage failures. The scraped Kakao image URL can still be used for this share.
  }

  return {
    imageUrl: kakaoImageUrl,
    imageSource: 'kakao_cache',
  }
}

async function shareWithKakao(url: string): Promise<ShareResult> {
  const kakao = await waitForKakaoSdk()

  if (!kakao?.Share) {
    throw new Error('Kakao JavaScript SDK is not ready')
  }

  const shareImage = await getKakaoShareImageUrl(kakao, getAbsolutePublicUrl('/bukae_shared_kakao.jpg'))

  kakao.Share.sendDefault({
    objectType: 'feed',
    content: {
      title: 'Bukae, 당신에게 딱 맞는 부캐',
      description: '영상기획, 쉬우면서 완성도 있게',
      imageUrl: shareImage.imageUrl,
      imageWidth: 1200,
      imageHeight: 1200,
      link: {
        mobileWebUrl: url,
        webUrl: url,
      },
    },
    buttons: [
      {
        title: '무료로 시작하기',
        link: {
          mobileWebUrl: url,
          webUrl: url,
        },
      },
    ],
  })

  return {
    method: 'kakao_share',
    imageSource: shareImage.imageSource,
    imageHost: getUrlHost(shareImage.imageUrl),
    imageScrapeErrorMessage: shareImage.imageScrapeErrorMessage,
  }
}

function KakaoTalkSymbol() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <path
        fill="black"
        d="M9 2.25c-4.14 0-7.5 2.64-7.5 5.9 0 2.1 1.42 3.95 3.55 5L4.38 15.6c-.08.3.26.55.52.38l2.92-1.94c.38.04.78.06 1.18.06 4.14 0 7.5-2.64 7.5-5.95 0-3.26-3.36-5.9-7.5-5.9Z"
      />
    </svg>
  )
}

export function MobileUnsupportedDialog() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [handoffId, setHandoffId] = useState('')
  const [mobileVisitorId, setMobileVisitorId] = useState('')
  const [shareState, setShareState] = useState<ShareState>('idle')
  const sharedRef = useRef(false)
  const shareStartedRef = useRef(false)
  const abandonedSentRef = useRef(false)

  const eventProperties = useMemo(() => ({
    feature: 'mobile_handoff',
    checkPoint: 'mobile_pc_handoff',
    flow: 'home',
    step: 'mobile_pc_handoff',
    page: typeof window === 'undefined' ? '/' : window.location.pathname,
    deviceCategory: 'mobile',
    handoffId,
    mobileVisitorId,
    handoffUrl: shareUrl,
  }), [handoffId, mobileVisitorId, shareUrl])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (pathname === '/mobile-preview') return
      if (!isMobileBrowser()) return

      const mobileVisitorId = getOrCreateMobileVisitorId()
      const handoffId = createVisitorId()
      const url = getShareUrl({ handoffId, mobileVisitorId })
      const traceId = createOperationalTraceId('mobile-access-blocked')
      const mobileVisitDate = getKoreanDateLabel()
      setHandoffId(handoffId)
      setMobileVisitorId(mobileVisitorId)
      setShareUrl(url)
      setIsOpen(true)

      if (shouldTrackDailyMobileVisit(mobileVisitDate)) {
        trackVercelEvent('mobile_access_blocked', {
          feature: 'mobile_handoff',
          checkPoint: 'mobile_pc_handoff',
          flow: 'home',
          step: 'mobile_pc_handoff',
          traceId,
          page: window.location.pathname,
          deviceCategory: 'mobile',
          handoffId,
          handoffUrl: url,
          opsStatus: 'viewed',
          blockReason: 'pc_only_service',
          mobileVisitorId,
          mobileVisitDate,
        })
      }
    }, 0)

    return () => window.clearTimeout(timer)
  }, [pathname])

  useEffect(() => {
    if (!isOpen) return

    const trackAbandoned = () => {
      if (shareStartedRef.current || sharedRef.current || abandonedSentRef.current) return
      abandonedSentRef.current = true
      trackVercelEvent('mobile_access_abandoned', {
        ...eventProperties,
      opsStatus: 'abandoned',
      errorCategory: 'mobile_dropoff',
      })
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        trackAbandoned()
      }
    }

    window.addEventListener('pagehide', trackAbandoned)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('pagehide', trackAbandoned)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [eventProperties, isOpen])

  const handleShare = async () => {
    const resolvedMobileVisitorId = mobileVisitorId || getOrCreateMobileVisitorId()
    const resolvedHandoffId = handoffId || createVisitorId()
    const url = shareUrl || getShareUrl({
      handoffId: resolvedHandoffId,
      mobileVisitorId: resolvedMobileVisitorId,
    })
    const traceId = createOperationalTraceId('mobile-url-share')
    if (!handoffId) setHandoffId(resolvedHandoffId)
    if (!mobileVisitorId) setMobileVisitorId(resolvedMobileVisitorId)
    if (!shareUrl) setShareUrl(url)
    shareStartedRef.current = true
    setShareState('sharing')
    trackVercelEvent('mobile_url_share_clicked', {
      ...eventProperties,
      checkPoint: 'mobile_url_share',
      step: 'mobile_url_share',
      handoffId: resolvedHandoffId,
      mobileVisitorId: resolvedMobileVisitorId,
      handoffUrl: url,
      traceId,
      opsStatus: 'started',
    })

    try {
      const shareResult = await shareWithKakao(url)

      sharedRef.current = true
      setShareState('copied')
      trackVercelEvent('mobile_url_share_clicked', {
        ...eventProperties,
        checkPoint: 'mobile_url_share',
        step: 'mobile_url_share',
        handoffId: resolvedHandoffId,
        mobileVisitorId: resolvedMobileVisitorId,
        handoffUrl: url,
        traceId,
        opsStatus: 'succeeded',
        shareMethod: shareResult.method,
        shareImageSource: shareResult.imageSource,
        shareImageHost: shareResult.imageHost,
        shareImageScrapeErrorMessage: shareResult.imageScrapeErrorMessage,
      })
    } catch (error) {
      const isAbortError = error instanceof DOMException && error.name === 'AbortError'
      const errorMessage = getErrorMessage(error)
      shareStartedRef.current = false
      setShareState(isAbortError ? 'idle' : 'failed')

      if (!isAbortError) {
        reportOperationalError(error, {
          eventName: 'mobile_url_share_failed',
          appErrorContext: 'mobile_url_share',
          feature: 'mobile_handoff',
          checkPoint: 'mobile_url_share',
          traceId,
          opsProperties: {
            ...eventProperties,
            checkPoint: 'mobile_url_share',
            step: 'mobile_url_share',
            handoffId: resolvedHandoffId,
            mobileVisitorId: resolvedMobileVisitorId,
            handoffUrl: url,
            opsStatus: 'failed',
            errorMessage,
          },
        })
      }
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-brand/80 px-5 py-8 text-white backdrop-blur-[10px]">
      <section
        aria-modal="true"
        aria-labelledby="mobile-unsupported-title"
        role="dialog"
        className="w-full max-w-[420px] rounded-lg border border-white/10 bg-white/10 p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.5)] backdrop-glass-strong"
      >
        <div className="mb-6 flex justify-center">
          <Image
            src="/logo.svg"
            alt="Bukae"
            width={208}
            height={64}
            priority
            className="h-auto w-[208px]"
          />
        </div>
        <h2 id="mobile-unsupported-title" className="text-[24px] font-semibold leading-[1.35] tracking-normal text-white">
          Bukae, 당신에게 딱 맞는 부캐
        </h2>
        <p className="mt-4 text-[15px] leading-[1.6] tracking-normal text-white/72">
          부캐에 오신걸 환영합니다!
          <br />
          서비스 이용은 PC에서만 가능해요😅
          <br />
          PC에서 이어볼 수 있게 URL을 보내드릴게요.
        </p>
        <button
          type="button"
          onClick={handleShare}
          disabled={shareState === 'sharing'}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] px-4 font-14-sm text-black/85 transition-all hover:scale-[1.02] hover:bg-[#FEE500]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FEE500] disabled:cursor-wait disabled:opacity-70"
        >
          <KakaoTalkSymbol />
          {shareState === 'sharing'
            ? '보내는 중'
            : shareState === 'copied'
              ? 'URL 보내기 완료'
              : shareState === 'failed'
                ? '다시 보내기'
                : '카카오톡으로 받기'}
        </button>
      </section>
    </div>
  )
}
