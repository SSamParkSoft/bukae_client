'use client'

import { useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowRight, Check, ChevronDown, Clapperboard, Link2, MonitorUp, Sparkles } from 'lucide-react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { HomeFooter } from '@/app/_components/HomeFooter'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const PRODUCTION_APP_ORIGIN = 'https://bukae.co.kr'
const MOBILE_VISITOR_ID_STORAGE_KEY = 'bukae_analyze:mobile-visitor-id'
const KAKAO_SHARE_IMAGE_STORAGE_KEY = 'bukae_analyze:kakao-share-image-url'

type ShareState = 'idle' | 'sharing' | 'sent' | 'failed'
type FaqItem = {
  question: string
  answer: string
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
  '레퍼런스는 있는데 내 주제로 바꾸기 어렵습니다.',
  '후킹, 장면 흐름, 자막 방향을 매번 새로 짜야 합니다.',
  '영상 주제는 있어도 촬영 가이드까지 연결하기 어렵습니다.',
]

const steps = [
  {
    icon: Link2,
    title: '레퍼런스 영상 입력',
    description: '분석하고 싶은 쇼츠, 릴스, 틱톡 URL을 넣습니다.',
  },
  {
    icon: Sparkles,
    title: 'AI가 구조와 포인트 분석',
    description: '후킹, 장면 전환, 톤, 시청 지속 포인트를 정리합니다.',
  },
  {
    icon: Clapperboard,
    title: '내 주제에 맞는 기획안 생성',
    description: '주제와 타깃에 맞춰 새 숏폼 기획과 촬영 가이드를 만듭니다.',
  },
]

const outputItems = [
  '첫 3초 후킹',
  '장면 구성',
  '대사와 자막 방향',
  '촬영 가이드',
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

function ProductScreenMock() {
  return (
    <div className="screen-shot rounded-lg border border-white/10 bg-white/[0.06] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop-glass-strong">
      <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
        <span className="font-14-sm text-white">Bukae(부캐)</span>
        <span className="rounded-full border border-highlight/25 px-3 py-1 font-12-md text-highlight">AI 기획</span>
      </div>
      <div className="space-y-3">
        <div className="rounded-lg border border-white/10 bg-brand/50 p-4">
          <p className="font-12-rg text-white/45">레퍼런스 분석</p>
          <p className="mt-2 font-20-md text-white">시선을 잡는 첫 장면과 반복 시청 포인트를 찾았어요.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {['핵심 훅', '장면 흐름', '자막 톤', '촬영 포인트'].map((item) => (
            <div key={item} className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
              <p className="font-14-md text-white">{item}</p>
              <div className="mt-3 h-1.5 rounded-full bg-white/10">
                <div className="h-full w-2/3 rounded-full bg-highlight/80" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function MobilePreviewLanding({ faqItems }: { faqItems: FaqItem[] }) {
  const rootRef = useRef<HTMLDivElement>(null)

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

  return (
    <div ref={rootRef} className="relative z-10 flex min-h-screen flex-col text-white">
      <main className="flex-1">
        <section className="mx-auto grid min-h-screen w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:items-center">
          <div>
            <div className="hero-reveal mb-8">
              <Image src="/logo.svg" alt="Bukae(부캐)" width={150} height={46} priority className="h-auto w-[150px]" />
            </div>
            <SectionLabel>Mobile preview</SectionLabel>
            <h1 className="hero-reveal mt-4 max-w-3xl font-32-sm text-white sm:text-[64px] sm:leading-none">
              모바일에서는 미리 보고, PC에서 기획을 완성하세요
            </h1>
            <p className="hero-reveal mt-6 max-w-2xl font-20-rg text-white/72">
              Bukae(부캐)는 레퍼런스 영상 분석부터 AI 숏폼 기획, 촬영 가이드까지 한 번에 이어지는 PC 기반
              작업 환경입니다.
            </p>
            <div className="hero-reveal mt-8 grid gap-3 sm:grid-cols-3">
              {['레퍼런스 분석', '기획안 생성', '촬영 가이드'].map((item) => (
                <div key={item} className="rounded-lg border border-white/10 bg-white/[0.05] px-4 py-3">
                  <p className="font-14-md text-white/82">{item}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="hero-reveal rounded-lg border border-white/10 bg-white/[0.06] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop-glass-strong">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-14-sm text-white">Bukae(부캐)</span>
              <span className="rounded-full border border-highlight/25 px-3 py-1 font-12-md text-highlight">PC 권장</span>
            </div>
            <div className="space-y-3">
              <div className="rounded-lg bg-brand/50 p-4">
                <p className="font-12-rg text-white/45">입력</p>
                <p className="mt-2 font-16-md text-white">레퍼런스 영상 URL과 바꾸고 싶은 주제</p>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                  <p className="font-14-md text-white">영상 구조</p>
                </div>
                <ArrowRight className="h-5 w-5 text-highlight" aria-hidden="true" />
                <div className="rounded-lg border border-highlight/25 bg-highlight/10 p-3">
                  <p className="font-14-md text-white">내 콘텐츠</p>
                </div>
              </div>
              <div className="rounded-lg bg-white/[0.04] p-4">
                <p className="font-12-rg text-white/45">결과</p>
                <p className="mt-2 font-20-md text-white">기획안, 장면 흐름, 촬영 포인트를 한 화면에서 확인</p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
          <div className="reveal max-w-3xl">
            <SectionLabel>Why Bukae(부캐)</SectionLabel>
            <h2 className="mt-3 font-32-sm text-white">숏폼 기획, 어디서부터 시작해야 할지 막막할 때</h2>
            <p className="mt-4 font-20-rg text-white/68">
              레퍼런스 영상은 많지만 내 콘텐츠로 바꾸는 과정은 여전히 어렵습니다. Bukae(부캐)는 AI 영상 기획의
              출발점을 잡고, 쇼츠 기획과 릴스 기획을 촬영 가능한 흐름으로 정리합니다.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {painPoints.map((point) => (
              <div key={point} className="step-card rounded-lg border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
                <Check className="mb-4 h-5 w-5 text-highlight" aria-hidden="true" />
                <p className="font-16-md text-white/82">{point}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div className="reveal">
            <SectionLabel>How it works</SectionLabel>
            <h2 className="mt-3 font-32-sm text-white">레퍼런스 URL만 넣으면 기획 흐름이 잡혀요</h2>
            <div className="mt-8 space-y-4">
              {steps.map((step) => {
                const Icon = step.icon
                return (
                  <div key={step.title} className="step-card flex gap-4 rounded-lg border border-white/10 bg-white/[0.05] p-5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-highlight/12 text-highlight">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-20-md text-white">{step.title}</h3>
                      <p className="mt-2 font-14-rg text-white/62">{step.description}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="reveal">
            <Image
              src="/bukae_shared_kakao.jpg"
              alt="Bukae(부캐) 서비스 화면 이미지"
              width={1200}
              height={1200}
              className="screen-shot aspect-square w-full rounded-lg border border-white/10 object-cover shadow-[0_24px_80px_rgba(0,0,0,0.42)]"
            />
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:items-center">
          <div className="reveal">
            <SectionLabel>Reference transfer</SectionLabel>
            <h2 className="mt-3 font-32-sm text-white">레퍼런스의 흐름은 살리고, 주제는 내 콘텐츠로</h2>
            <p className="mt-4 font-20-rg text-white/68">
              레퍼런스 영상의 흐름과 구성을 참고하되, 영상 주제, 장소, 제품, 타깃만 내 콘텐츠에 맞게 바꿔
              기획할 수 있어요.
            </p>
          </div>
          <div className="reveal rounded-lg border border-white/10 bg-white/[0.06] p-5 backdrop-glass-strong">
            <div className="grid gap-3">
              <div className="rounded-lg border border-white/10 bg-brand/55 p-4">
                <p className="font-12-rg text-white/45">레퍼런스</p>
                <p className="mt-2 font-20-md text-white">특정 장소를 소개하는 영상</p>
              </div>
              <div className="flex justify-center text-highlight">
                <ArrowRight className="h-6 w-6 rotate-90" aria-hidden="true" />
              </div>
              <div className="rounded-lg border border-highlight/30 bg-highlight/10 p-4">
                <p className="font-12-rg text-highlight/70">내 영상</p>
                <p className="mt-2 font-20-md text-white">내가 소개하고 싶은 다른 장소 또는 제품</p>
              </div>
            </div>
            <p className="mt-5 font-14-rg text-white/62">
              Bukae(부캐)는 주제, 맥락, 장면 흐름, 촬영 포인트를 새 콘텐츠에 맞게 다시 정리합니다.
            </p>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <ProductScreenMock />
          <div className="reveal">
            <SectionLabel>Output preview</SectionLabel>
            <h2 className="mt-3 font-32-sm text-white">기획안에서 촬영 가이드까지</h2>
            <p className="mt-4 font-20-rg text-white/68">
              레퍼런스 영상 분석 결과를 바탕으로 바로 촬영에 쓸 수 있는 AI 숏폼 기획안을 만듭니다.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {outputItems.map((item) => (
                <div key={item} className="output-item rounded-lg border border-white/10 bg-white/[0.05] p-4">
                  <p className="font-16-md text-white">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-4xl px-5 py-20 sm:px-8">
          <div className="reveal text-center">
            <SectionLabel>FAQ</SectionLabel>
            <h2 className="mt-3 font-32-sm text-white">자주 묻는 질문</h2>
            <p className="mt-4 font-16-rg text-white/62">
              FAQ는 토글로 접고 펼칠 수 있지만, 검색 엔진이 읽을 수 있도록 질문과 답변을 페이지 HTML에 함께
              렌더링합니다.
            </p>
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

        <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-5 py-20 sm:px-8">
          <div className="reveal mb-8 flex h-12 w-12 items-center justify-center rounded-full bg-highlight/15 text-highlight">
            <MonitorUp className="h-6 w-6" aria-hidden="true" />
          </div>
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
