'use client'

import { useEffect, useMemo, useRef, useState, type TouchEvent, type WheelEvent } from 'react'
import Image from 'next/image'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowDown, Captions, CheckCircle2, ChevronDown, Frown, Sparkles } from 'lucide-react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { HomeFooter } from '@/app/_components/HomeFooter'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const PRODUCTION_APP_ORIGIN = 'https://bukae.co.kr'
const MOBILE_VISITOR_ID_STORAGE_KEY = 'bukae_analyze:mobile-visitor-id'
const KAKAO_SHARE_IMAGE_STORAGE_KEY = 'bukae_analyze:kakao-share-image-url'
const MOBILE_PREVIEW_SECTION_SELECTOR = '[data-mobile-preview-section]'
const SECTION_SNAP_DEBOUNCE_MS = 160
const WORKFLOW_SNAP_DEBOUNCE_MS = 120
const WORKFLOW_SCROLL_LOCK_MS = 460
const WORKFLOW_WHEEL_THRESHOLD = 18
const WORKFLOW_TOUCH_THRESHOLD = 42

type ShareState = 'idle' | 'sharing' | 'sent' | 'failed'
type FaqItem = {
  question: string
  answer: string
}

type WorkflowImage = {
  src: string
  alt: string
  width: number
  height: number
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

const painPoints = [
  '레퍼런스 영상을 분석하려면 해외 서비스를 이용해야하는데 한국만의 감성을 이해 못하는거 같아요.',
  '다른 서비스를 사용해서 스크립트 추출해봤는데 정작 중요한 부분을 놓치곤 합니다.',
  '레퍼런스 영상을 분석해서 나만의 기획안과 촬영 가이드를 만들고 싶은데 시작이 어렵습니다.',
]

const solutionPoints = [
  {
    title: '숏폼 맥락까지 분석',
    description: '번역된 의미만 보지 않고, 국내 영상의 말투와 자막 호흡, 장면 전환 감각까지 함께 읽어요.',
    Icon: Sparkles,
  },
  {
    title: '자막·나레이션 분리',
    description: '자막과 나레이션을 따로 추출해서, 말보다 자막이 중심인 영상도 문제없이 분석해요.',
    Icon: Captions,
  },
  {
    title: '내 영상으로 전환',
    description: '레퍼런스 분석부터 내 주제에 맞는 기획안과 촬영 가이드로 바꾸는 과정까지 이어가요.',
    Icon: CheckCircle2,
  },
]

const steps = [
  {
    id: 'workflow-url-input',
    title: '각 페이지 URL 입력',
    description: '분석할 레퍼런스 영상 URL을 입력해요.',
    description2: '지원: YouTube, Instagram, TikTok',
    image: {
      src: '/bukae_capture/bukae-ai-shorts-planning-url-input.webp',
      alt: 'Bukae(부캐) AI 숏폼 기획 서비스의 레퍼런스 영상 URL 입력 화면',
      width: 1920,
      height: 930,
    },
  },
  {
    id: 'workflow-video-analysis',
    title: '영상 분석',
    description: '레퍼런스의 썸네일, 훅, 영상구조, 자막을 분석해요.',
    description2: '영상을 상세히 분석하는 단계에요.',
    image: {
      src: '/bukae_capture/bukae-ai-reference-video-analysis.webp',
      alt: 'Bukae(부캐) AI 숏폼 기획을 위한 레퍼런스 영상 썸네일 훅 영상 구조 자막 분석 화면',
      width: 1920,
      height: 928,
    },
  },
  {
    id: 'workflow-planning-preset',
    title: '기획 프리세팅',
    description: '어떤 방식의 영상을 만들지 선택하는 단계에요. ',
    description2: '추출된 자막과 나레이션 중 선택 가능해요.',
    image: {
      src: '/bukae_capture/bukae-ai-planning-preset-form.webp',
      alt: 'Bukae(부캐) AI 숏폼 기획을 위한 영상 소스와 레퍼런스 활용 프리세팅 화면',
      width: 1920,
      height: 928,
    },
  },
  {
    id: 'workflow-pt1-questions',
    title: 'PT.1 의견 반영',
    description: '추출된 스크립트를 마음껏 수정해요.',
    description2: '막막하지 않게 부캐가 옆에서 도움을 드릴게요.',
    image: {
      src: '/bukae_capture/bukae-ai-pt1-question-answer-screen.webp',
      alt: 'Bukae(부캐) AI 숏폼 기획 PT.1 질문 답변 화면',
      width: 1920,
      height: 928,
    },
  },
  {
    id: 'workflow-chatbot-review',
    title: '챗봇 기획 보완',
    description: '콘티 제작 전 부족한 점을 대화로 보완해요.',
    description2: '더 구체적인 실행 방향을 만들 수 있어요.',
    image: {
      src: '/bukae_capture/bukae-ai-planning-chatbot-review.webp',
      alt: 'Bukae(부캐) AI 숏폼 기획안을 챗봇으로 보완해 더 구체적인 실행 방향을 만드는 화면',
      width: 1920,
      height: 930,
    },
  },
  {
    id: 'workflow-shooting-guide',
    title: '촬영 가이드',
    description: '3분만에 나만의 촬영 가이드를 받아보세요.',
    description2: 'AI촬영감독의 자세한 디렉팅도 포함돼요.',
    image: {
      src: '/bukae_capture/bukae-ai-shooting-guide.webp',
      alt: 'Bukae(부캐) AI 숏폼 기획안을 바탕으로 촬영 가이드와 스크립트를 생성하는 화면',
      width: 1920,
      height: 928,
    },
  },
  {
    id: 'workflow-pdf-download',
    title: 'PDF로 저장',
    description: '촬영 가이드를 PDF로 저장할 수 있어요.',
    description2: '저장한 PDF를 실제 촬영할 때 이용해보세요.',
    image: {
      src: '/bukae_capture/bukae-ai-pdfwebp.webp',
      alt: 'Bukae(부캐) 촬영가이드와 스크립트를 PDF로 저장하는 화면',
      width: 1928,
      height: 950,
    },
  },
]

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

function getHandoffUrl(handoffId: string, mobileVisitorId: string): string {
  const url = new URL('/', PRODUCTION_APP_ORIGIN)
  url.searchParams.set('handoffId', handoffId)
  url.searchParams.set('mobileVisitorId', mobileVisitorId)
  return url.toString()
}

function getAbsolutePublicUrl(path: string): string {
  return new URL(path, PRODUCTION_APP_ORIGIN).toString()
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

async function waitForKakaoSdk(): Promise<KakaoSdk | null> {
  const startedAt = Date.now()

  while (Date.now() - startedAt < 2000) {
    const kakao = initializeKakaoSdk()
    if (kakao?.Share) return kakao
    await new Promise((resolve) => window.setTimeout(resolve, 100))
  }

  return initializeKakaoSdk()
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

async function getKakaoShareImageUrl(kakao: KakaoSdk, imageUrl: string): Promise<string> {
  const cacheKey = `${KAKAO_SHARE_IMAGE_STORAGE_KEY}:${imageUrl}`

  try {
    const cachedImageUrl = window.sessionStorage.getItem(cacheKey)
    if (cachedImageUrl) return cachedImageUrl
  } catch {
    // Ignore storage failures and share the direct image URL.
  }

  if (!kakao.Share?.scrapImage) return imageUrl

  try {
    const response = await kakao.Share.scrapImage({ imageUrl })
    const kakaoImageUrl = response.infos?.original?.url
    if (!kakaoImageUrl) return imageUrl

    try {
      window.sessionStorage.setItem(cacheKey, kakaoImageUrl)
    } catch {
      // Ignore storage failures. The scraped image URL can still be used.
    }

    return kakaoImageUrl
  } catch {
    return imageUrl
  }
}

async function shareWithKakao(url: string) {
  const kakao = await waitForKakaoSdk()

  if (!kakao?.Share) {
    throw new Error('Kakao JavaScript SDK is not ready')
  }

  const imageUrl = await getKakaoShareImageUrl(kakao, getAbsolutePublicUrl('/bukae_shared_kakao.jpg'))

  kakao.Share.sendDefault({
    objectType: 'feed',
    content: {
      title: 'Bukae(부캐), AI 숏폼 영상 기획 서비스',
      description: '레퍼런스 영상 하나로 기획안부터 촬영 가이드까지 완성해보세요.',
      imageUrl,
      imageWidth: 1200,
      imageHeight: 1200,
      link: {
        mobileWebUrl: url,
        webUrl: url,
      },
    },
    buttons: [
      {
        title: 'PC에서 시작하기',
        link: {
          mobileWebUrl: url,
          webUrl: url,
        },
      },
    ],
  })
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

function HandoffCta({ location }: { location: 'hero' | 'final' }) {
  const [shareState, setShareState] = useState<ShareState>('idle')

  const buttonText = useMemo(() => {
    if (shareState === 'sharing') return '보내는 중'
    if (shareState === 'sent') return '링크 보내기 완료'
    if (shareState === 'failed') return '다시 보내기'
    return '카카오톡으로 링크받기'
  }, [shareState])

  const handleShare = async () => {
    const handoffId = createVisitorId()
    const mobileVisitorId = getOrCreateMobileVisitorId()
    const handoffUrl = getHandoffUrl(handoffId, mobileVisitorId)
    const traceId = createOperationalTraceId('mobile-preview-url-share')

    setShareState('sharing')
    trackVercelEvent('mobile_url_share_clicked', {
      feature: 'mobile_handoff',
      checkPoint: 'mobile_preview_url_share',
      flow: 'mobile_preview',
      step: location,
      handoffId,
      mobileVisitorId,
      handoffUrl,
      traceId,
      opsStatus: 'started',
    })

    try {
      await shareWithKakao(handoffUrl)
      setShareState('sent')
      trackVercelEvent('mobile_url_share_clicked', {
        feature: 'mobile_handoff',
        checkPoint: 'mobile_preview_url_share',
        flow: 'mobile_preview',
        step: location,
        handoffId,
        mobileVisitorId,
        handoffUrl,
        traceId,
        opsStatus: 'succeeded',
      })
    } catch (error) {
      setShareState('failed')
      reportOperationalError(error, {
        eventName: 'mobile_url_share_failed',
        appErrorContext: 'mobile_url_share',
        feature: 'mobile_handoff',
        checkPoint: 'mobile_preview_url_share',
        traceId,
        opsProperties: {
          flow: 'mobile_preview',
          step: location,
          handoffId,
          mobileVisitorId,
          handoffUrl,
          opsStatus: 'failed',
          errorMessage: getErrorMessage(error),
        },
      })
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={shareState === 'sharing'}
      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] px-5 font-14-sm text-black/85 shadow-[0_14px_34px_rgba(254,229,0,0.2)] transition-all hover:scale-[1.02] hover:bg-[#FEE500]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FEE500] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
    >
      <KakaoTalkSymbol />
      {buttonText}
    </button>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-14-sm uppercase text-highlight/80">
      {children}
    </p>
  )
}

function WorkflowScreenshotFrame({ image }: { image: WorkflowImage }) {
  return (
    <div className="screen-shot overflow-hidden rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
      <Image
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes="(max-width: 1024px) 86vw, 760px"
        className="block h-auto w-full"
      />
    </div>
  )
}

export function MobilePreviewLanding({ faqItems }: { faqItems: FaqItem[] }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const workflowRailRef = useRef<HTMLDivElement>(null)
  const workflowScrollRafRef = useRef<number | null>(null)
  const workflowScrollTimeoutRef = useRef<number | null>(null)
  const workflowUnlockTimeoutRef = useRef<number | null>(null)
  const workflowAutoSnappingRef = useRef(false)
  const workflowInputLockedRef = useRef(false)
  const workflowTouchStartRef = useRef<{ x: number; y: number } | null>(null)
  const [activeStepIndex, setActiveStepIndex] = useState(0)

  useGSAP(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      gsap.set('.reveal, .screen-shot, .step-card, .output-item', { autoAlpha: 1, y: 0, scale: 1 })
      return
    }

    gsap.from('.hero-reveal', {
      autoAlpha: 0,
      y: 28,
      duration: 0.8,
      ease: 'power3.out',
      stagger: 0.12,
    })

    gsap.utils.toArray<HTMLElement>('.reveal').forEach((item) => {
      gsap.from(item, {
        autoAlpha: 0,
        y: 36,
        duration: 0.72,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: item,
          start: 'top 82%',
        },
      })
    })

    gsap.utils.toArray<HTMLElement>('.step-card, .output-item').forEach((item) => {
      gsap.from(item, {
        autoAlpha: 0,
        y: 24,
        duration: 0.6,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: item,
          start: 'top 86%',
        },
      })
    })

    gsap.utils.toArray<HTMLElement>('.screen-shot').forEach((item) => {
      gsap.from(item, {
        autoAlpha: 0,
        scale: 0.94,
        y: 36,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: item,
          start: 'top 82%',
        },
      })
    })
  }, { scope: rootRef })

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    let sectionScrollRaf: number | null = null
    let sectionScrollTimeout: number | null = null
    let isSectionAutoSnapping = false

    const getSections = () => (
      Array.from(rootRef.current?.querySelectorAll<HTMLElement>(MOBILE_PREVIEW_SECTION_SELECTOR) ?? [])
    )

    const findNearestSection = () => {
      const sections = getSections()
      if (sections.length === 0) return null

      const viewportCenter = window.innerHeight / 2
      return sections.reduce<HTMLElement | null>((nearestSection, section) => {
        if (!nearestSection) return section

        const currentDistance = Math.abs(section.getBoundingClientRect().top + section.offsetHeight / 2 - viewportCenter)
        const nearestDistance = Math.abs(
          nearestSection.getBoundingClientRect().top + nearestSection.offsetHeight / 2 - viewportCenter
        )

        return currentDistance < nearestDistance ? section : nearestSection
      }, null)
    }

    const snapToNearestSection = () => {
      const isNearDocumentBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 48
      if (isSectionAutoSnapping || isNearDocumentBottom) return

      const nearestSection = findNearestSection()
      if (!nearestSection || Math.abs(nearestSection.getBoundingClientRect().top) < 2) return

      isSectionAutoSnapping = true
      nearestSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
      window.setTimeout(() => {
        isSectionAutoSnapping = false
      }, 520)
    }

    const handleSectionScroll = () => {
      if (isSectionAutoSnapping || sectionScrollRaf !== null) return

      sectionScrollRaf = window.requestAnimationFrame(() => {
        sectionScrollRaf = null
        if (sectionScrollTimeout !== null) window.clearTimeout(sectionScrollTimeout)
        sectionScrollTimeout = window.setTimeout(snapToNearestSection, SECTION_SNAP_DEBOUNCE_MS)
      })
    }

    window.addEventListener('scroll', handleSectionScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleSectionScroll)
      if (sectionScrollRaf !== null) window.cancelAnimationFrame(sectionScrollRaf)
      if (sectionScrollTimeout !== null) window.clearTimeout(sectionScrollTimeout)
      if (workflowScrollRafRef.current !== null) window.cancelAnimationFrame(workflowScrollRafRef.current)
      if (workflowScrollTimeoutRef.current !== null) window.clearTimeout(workflowScrollTimeoutRef.current)
      if (workflowUnlockTimeoutRef.current !== null) window.clearTimeout(workflowUnlockTimeoutRef.current)
    }
  }, [])

  const getNearestWorkflowStepIndex = () => {
    const rail = workflowRailRef.current
    const cards = Array.from(rail?.children ?? []).filter(
      (child): child is HTMLElement => child instanceof HTMLElement
    )
    if (!rail || cards.length === 0) return activeStepIndex

    const railCenter = rail.scrollLeft + rail.clientWidth / 2
    const nearestCardIndex = cards.reduce((nearestIndex, card, index) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2
      const nearestCard = cards[nearestIndex]
      const nearestCenter = nearestCard.offsetLeft + nearestCard.offsetWidth / 2

      return Math.abs(cardCenter - railCenter) < Math.abs(nearestCenter - railCenter)
        ? index
        : nearestIndex
    }, 0)

    return Math.min(steps.length - 1, Math.max(0, nearestCardIndex))
  }

  const setWorkflowScrollLock = () => {
    workflowAutoSnappingRef.current = true
    workflowInputLockedRef.current = true
    if (workflowUnlockTimeoutRef.current !== null) window.clearTimeout(workflowUnlockTimeoutRef.current)

    workflowUnlockTimeoutRef.current = window.setTimeout(() => {
      workflowAutoSnappingRef.current = false
      workflowInputLockedRef.current = false
    }, WORKFLOW_SCROLL_LOCK_MS)
  }

  const scrollWorkflowStepIntoView = (index: number) => {
    const rail = workflowRailRef.current
    const card = rail?.children.item(index)
    if (!rail || !(card instanceof HTMLElement)) return

    const targetLeft = card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2
    const maxScrollLeft = rail.scrollWidth - rail.clientWidth
    const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, targetLeft))

    setWorkflowScrollLock()
    rail.scrollTo({
      left: nextScrollLeft,
      behavior: 'smooth',
    })
    setActiveStepIndex(index)
  }

  const handleWorkflowScroll = () => {
    if (workflowAutoSnappingRef.current || workflowScrollRafRef.current !== null) return

    workflowScrollRafRef.current = window.requestAnimationFrame(() => {
      workflowScrollRafRef.current = null
      const nextIndex = getNearestWorkflowStepIndex()
      setActiveStepIndex(nextIndex)

      if (workflowScrollTimeoutRef.current !== null) {
        window.clearTimeout(workflowScrollTimeoutRef.current)
      }

      workflowScrollTimeoutRef.current = window.setTimeout(() => {
        const snappedIndex = getNearestWorkflowStepIndex()
        scrollWorkflowStepIntoView(snappedIndex)
      }, WORKFLOW_SNAP_DEBOUNCE_MS)
    })
  }

  const handleWorkflowWheel = (event: WheelEvent<HTMLDivElement>) => {
    const primaryDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ? event.deltaX
      : event.deltaY

    if (Math.abs(primaryDelta) < WORKFLOW_WHEEL_THRESHOLD) return

    event.preventDefault()
    if (workflowInputLockedRef.current) return

    const direction = primaryDelta > 0 ? 1 : -1
    const nextIndex = Math.min(steps.length - 1, Math.max(0, activeStepIndex + direction))
    scrollWorkflowStepIntoView(nextIndex)
  }

  const handleWorkflowTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches.item(0)
    if (!touch) return
    workflowTouchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleWorkflowTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const touchStart = workflowTouchStartRef.current
    const touch = event.changedTouches.item(0)
    workflowTouchStartRef.current = null
    if (!touchStart || !touch || workflowInputLockedRef.current) return

    const deltaX = touch.clientX - touchStart.x
    const deltaY = touch.clientY - touchStart.y
    if (Math.abs(deltaX) < WORKFLOW_TOUCH_THRESHOLD || Math.abs(deltaX) < Math.abs(deltaY)) return

    const direction = deltaX < 0 ? 1 : -1
    const nextIndex = Math.min(steps.length - 1, Math.max(0, activeStepIndex + direction))
    scrollWorkflowStepIntoView(nextIndex)
  }

  const handleWorkflowIndicatorClick = (index: number) => {
    scrollWorkflowStepIntoView(index)
  }

  return (
    <div ref={rootRef} data-mobile-preview-root className="relative z-10 flex min-h-screen flex-col text-white">
      <main className="flex-1">
        <section
          id="mobile-preview-hero"
          data-mobile-preview-section
          className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-5 py-16 text-center sm:px-8"
        >
          <div className="hero-reveal mb-8 flex justify-center">
            <Image src="/logo.svg" alt="Bukae(부캐)" width={164} height={50} priority className="h-auto w-[164px]" />
          </div>
          <h1 className="hero-reveal mx-auto max-w-[calc(100vw-40px)] whitespace-nowrap text-[clamp(28px,7vw,32px)] font-semibold leading-[1.18] tracking-normal text-white">
            Bukae, 당신에게 딱 맞는 부캐
          </h1>
          <p className="hero-reveal mx-auto mt-6 max-w-2xl text-[clamp(21px,5.4vw,24px)] font-normal leading-[1.35] tracking-normal text-white/80">
            레퍼런스 하나로 숏폼 기획 완성하세요.
          </p>
          <p className="hero-reveal mx-auto mt-5 max-w-2xl font-16-rg text-white/62">
            AI가 콘셉트부터 촬영 가이드까지 정리해드려요.
          </p>
          <button
            type="button"
            aria-label="다음 섹션으로 이동"
            onClick={() => document.getElementById('mobile-preview-why')?.scrollIntoView({ behavior: 'smooth' })}
            className="hero-reveal absolute bottom-8 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center text-white/70 transition-colors hover:text-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            <ArrowDown className="h-8 w-8 animate-bounce" aria-hidden="true" />
          </button>
        </section>

        <section
          id="mobile-preview-why"
          data-mobile-preview-section
          className="mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-5 py-20 sm:px-8"
        >
          <div className="reveal max-w-3xl">
            <SectionLabel>Why Bukae(부캐)</SectionLabel>
            <h2 className="mt-3 flex flex-col gap-2 font-32-sm text-white">
              <span>레퍼런스는 많은데,</span>
              <span>내 콘텐츠로 만들기 어렵다면</span>
            </h2>
            <p className="mt-4 flex flex-col gap-2 font-20-rg text-white/68">
              <span>Bukae(부캐)는 참고 영상을 분석해 내 주제에 맞는 숏폼 기획 흐름으로 바꿔줍니다.</span>
              <span>이런 고민을 하고 계시지 않으신가요?</span>
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {painPoints.map((point) => (
              <div key={point} className="step-card rounded-lg border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
                <Frown className="mb-4 h-5 w-5 text-red-500" aria-hidden="true" />
                <p className="font-16-md text-white/82">{point}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="mobile-preview-solution"
          data-mobile-preview-section
          className="mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-5 py-20 sm:px-8"
        >
          <div className="reveal max-w-3xl">
            <SectionLabel>Solution</SectionLabel>
            <h2 className="mt-3 flex flex-col gap-2 font-32-sm text-white">
              <span>자막과 나레이션을 따로 읽어</span>
              <span>분석 정확도를 끌어올립니다</span>
            </h2>
            <p className="mt-4 max-w-3xl font-20-rg text-white/68">
              화면 자막 OCR과 음성 나레이션을 분리 추출한 뒤, 장면 단위로 다시 맞춰 숏폼 기획 흐름으로 정리합니다.
            </p>
          </div>
          <div className="reveal mt-10 rounded-lg border border-highlight/25 bg-highlight/10 p-6 backdrop-blur">
            <p className="font-14-sm uppercase text-highlight/80">Extraction accuracy</p>
            <div className="mt-3 flex items-end gap-3">
              <strong className="text-[clamp(64px,18vw,112px)] font-semibold leading-none tracking-normal text-white">
                90%
              </strong>
              <span className="pb-3 text-[clamp(28px,8vw,48px)] font-semibold leading-none text-highlight">+</span>
            </div>
            <p className="mt-4 max-w-2xl font-16-rg text-white/70">
              자막과 나레이션을 하나로 뭉개지 않고 따로 추출해, 놓치기 쉬운 화면 문구와 말의 흐름을 함께 확인합니다.
            </p>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {solutionPoints.map(({ title, description, Icon }) => (
              <div key={title} className="step-card rounded-lg border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
                <Icon className="mb-4 h-5 w-5 text-highlight" aria-hidden="true" />
                <h3 className="font-18-md text-white">{title}</h3>
                <p className="mt-3 font-14-rg text-white/64">{description}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="mobile-preview-how-it-works"
          data-mobile-preview-section
          className="mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-5 py-20 sm:px-8"
        >
          <div className="reveal">
            <SectionLabel>How it works</SectionLabel>
            <h2 className="mt-3 flex flex-col gap-2 max-w-3xl font-32-sm text-white">
              <span>실제 화면 흐름으로 보는</span>
              <span>Bukae(부캐)</span>
            </h2>
            <p className="mt-4 max-w-3xl font-20-rg text-white/68">
            레퍼런스 링크만 넣으면 기획 흐름이 완성돼요.
            </p>
          </div>
          <div
            ref={workflowRailRef}
            onScroll={handleWorkflowScroll}
            onWheel={handleWorkflowWheel}
            onTouchStart={handleWorkflowTouchStart}
            onTouchEnd={handleWorkflowTouchEnd}
            aria-label="Bukae(부캐) 사용 흐름"
            className="mt-10 flex touch-pan-y snap-x snap-mandatory gap-5 overflow-x-auto px-[7vw] pb-5 scroll-smooth [-webkit-overflow-scrolling:touch] lg:px-[calc((100%_-_760px)/2)]"
          >
            {steps.map((step, index) => (
              <article
                id={step.id}
                key={step.title}
                className="reveal grid w-[min(86vw,760px)] flex-none snap-center gap-6 rounded-lg border border-white/10 bg-white/[0.04] p-4 backdrop-blur lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:p-5"
              >
                <div>
                  <p className="font-14-sm text-highlight/80">{String(index + 1).padStart(2, '0')}</p>
                  <h3 className="mt-3 font-28-md text-white">{step.title}</h3>
                  <p className="mt-3 font-16-rg text-white/64">{step.description}</p>
                  <p className="mt-3 font-16-rg text-white/64">{step.description2}</p>
                </div>
                <WorkflowScreenshotFrame image={step.image} />
              </article>
            ))}
          </div>
          <div className="mt-1 flex justify-center gap-2" aria-label="Bukae(부캐) 사용 흐름 위치">
            {steps.map((step, index) => (
              <button
                key={step.title}
                type="button"
                aria-label={`${step.title} 보기`}
                aria-current={activeStepIndex === index ? 'step' : undefined}
                onClick={() => handleWorkflowIndicatorClick(index)}
                className={`h-2.5 w-2.5 rounded-full transition-all ${
                  activeStepIndex === index
                    ? 'scale-110 bg-highlight shadow-[0_0_14px_rgba(174,255,250,0.55)]'
                    : 'bg-highlight/25 hover:bg-highlight/50'
                }`}
              />
            ))}
          </div>
        </section>

        <section
          id="mobile-preview-faq"
          data-mobile-preview-section
          className="mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col justify-center px-5 py-20 sm:px-8"
        >
          <div className="reveal text-center">
            <SectionLabel>FAQ</SectionLabel>
            <h2 className="mt-3 font-32-sm text-white">자주 묻는 질문</h2>
          </div>
          <div className="mt-10 space-y-3">
            {faqItems.map((item, index) => (
              <details
                key={item.question}
                className="reveal group rounded-lg border border-white/10 bg-white/[0.05] p-5 backdrop-blur"
                open={index === 0}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 font-20-md text-white">
                  {item.question}
                  <ChevronDown className="h-5 w-5 shrink-0 text-white/50 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-4 font-16-rg text-white/65">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section
          id="mobile-preview-cta"
          data-mobile-preview-section
          className="mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center px-5 py-20 sm:px-8"
        >
          <div className="max-w-4xl">
            <p className="reveal font-32-sm text-white">Bukae(부캐). Chat. Plan. Create.</p>
            <h2 className="reveal mt-3 max-w-3xl font-32-sm text-white sm:text-[72px] sm:leading-none">
              Plan Your Shorts
            </h2>
            <p className="reveal mt-6 max-w-2xl font-24-rg text-white/80">
              레퍼런스 영상 하나로, 내 숏폼 기획을 빠르게 완성하세요.
            </p>
            <p className="reveal mt-5 max-w-2xl font-16-rg text-white/64">
              지금 보고 있는 링크를 카카오톡으로 보내두면 PC에서 바로 Bukae(부캐)를 열고 숏폼 기획을 시작할 수
              있어요.
            </p>
            <div className="reveal mt-8">
              <HandoffCta location="final" />
            </div>
          </div>
        </section>
      </main>
      <HomeFooter />
    </div>
  )
}
