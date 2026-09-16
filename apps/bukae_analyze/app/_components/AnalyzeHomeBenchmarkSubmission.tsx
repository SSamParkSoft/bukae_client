'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lightbulb, ScanSearch } from 'lucide-react'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { PageLoadingState } from '@/components/loading/PageLoadingState'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import { TIKTOK_SUBMISSION_PAUSED } from '@/features/referenceIntelligence/lib/referenceSubmission'
import { ReferenceSubmissionModal } from '@/features/referenceIntelligence/ui/ReferenceSubmissionModal'
import { AnalyzeHomeCommonAnalysisModal } from './AnalyzeHomeCommonAnalysisModal'

const platformCardClassName = 'flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-13-md text-white/75 transition-all hover:border-highlight/50 hover:bg-highlight/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'

const keepTransitionOpen = () => {}

function AnalysisNavigationStatus() {
  const focusRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement>(null)
  const dialogRef = useDialogFocus({ open: true, onClose: keepTransitionOpen, returnFocusRef, initialFocusRef: focusRef })

  return (
    <ModalPortal>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-busy="true" aria-label="분석 화면으로 이동" className="fixed inset-0 z-[110] bg-brand">
        <div ref={focusRef} tabIndex={-1} className="absolute inset-0 outline-none">
          <PageLoadingState label="분석 화면으로 이동하고 있어요." />
        </div>
      </div>
    </ModalPortal>
  )
}

export function AnalyzeHomeBenchmarkSubmission() {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isCommonOpen, setIsCommonOpen] = useState(false)
  const [isNavigating, setIsNavigating] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const commonTriggerRef = useRef<HTMLButtonElement>(null)

  const prepareAnalysisPage = () => {
    router.prefetch('/reference')
    // This dynamic route has no loading boundary, so also warm its client code.
    // A failed preload must not prevent submission; navigation can load it again.
    void import('@/features/referenceIntelligence/ui/ReferenceIntelligencePage').catch(() => {})
  }

  const handleClose = useCallback(() => setIsOpen(false), [])
  const handleSubmitted = useCallback((referenceAnalysisId: string) => {
    setIsNavigating(true)
    setIsOpen(false)
    router.push(`/reference?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`)
  }, [router])
  const handleCommonClose = useCallback(() => setIsCommonOpen(false), [])
  const handleCommonSubmitted = useCallback((referenceIdeationId: string) => {
    setIsNavigating(true)
    setIsCommonOpen(false)
    router.push(`/reference?referenceIdeationId=${encodeURIComponent(referenceIdeationId)}`)
  }, [router])

  if (isNavigating) return <AnalysisNavigationStatus />

  return (
    <>
      <div data-home-enter className="grid w-full max-w-[360px] grid-cols-1 gap-6 px-6 sm:max-w-[528px] sm:grid-cols-2 sm:gap-3 sm:px-0">
        <div className="flex flex-col gap-3 text-center">
          <button
            ref={triggerRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-describedby="home-reference-description"
            onClick={() => { setIsOpen(true); prepareAnalysisPage() }}
            className="flex min-h-14 items-center justify-center rounded-xl border border-highlight bg-highlight px-5 py-4 text-center text-[15px] font-semibold leading-6 text-[#151719] hover:border-white hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-highlight"
          >
            레퍼런스 분석
          </button>
          <div className="flex items-center justify-center gap-1 px-2 pt-1 text-center">
            <span className="flex size-4 shrink-0 items-center justify-center text-white/55" aria-hidden="true">
              <ScanSearch size={16} strokeWidth={1.5} />
            </span>
            <p id="home-reference-description" className="text-[13px] leading-relaxed text-white/55">
              좋은 영상의 <span className="text-white/80">구성과 표현</span>을
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 text-center">
          <button
            ref={commonTriggerRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isCommonOpen}
            aria-describedby="home-ideation-description"
            onClick={() => { setIsCommonOpen(true); prepareAnalysisPage() }}
            className="flex min-h-14 items-center justify-center rounded-xl border border-white/25 bg-[#242729] px-5 py-4 text-center text-[15px] font-semibold leading-6 text-white hover:border-white/50 hover:bg-[#303437] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-highlight"
          >
            기획 인사이트
          </button>
          <div className="flex items-center justify-center gap-1 px-2 pt-1 text-center">
            <span className="flex size-4 shrink-0 items-center justify-center text-white/55" aria-hidden="true">
              <Lightbulb size={16} strokeWidth={1.5} />
            </span>
            <p id="home-ideation-description" className="text-[13px] leading-relaxed text-white/55">
              레퍼런스를 <span className="text-white/80">영상 아이디어</span>로
            </p>
          </div>
        </div>
      </div>
      <section data-home-enter aria-label="지원 플랫폼" className="w-full max-w-[640px] px-4 sm:px-0">
        <p className="mb-3 text-center font-12-md tracking-[0.14em] text-white/45">SUPPORTED PLATFORMS</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <a href="https://www.youtube.com" target="_blank" rel="noopener noreferrer" className={platformCardClassName}>
            <YouTubeShortsIcon className="size-5" />
            YouTube Shorts
          </a>
          <a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" className={platformCardClassName}>
            <InstagramIcon className="size-5" />
            Instagram Reels
          </a>
          {TIKTOK_SUBMISSION_PAUSED ? (
            <button type="button" disabled aria-label="TikTok Shorts 일시 중단" className="flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] font-13-md text-white/35">
              <TikTokIcon className="size-5 opacity-40 grayscale" />
              TikTok Shorts
              <span className="text-[11px]">일시 중단</span>
            </button>
          ) : (
            <a href="https://www.tiktok.com" target="_blank" rel="noopener noreferrer" className={platformCardClassName}>
              <TikTokIcon className="size-5" />
              TikTok Shorts
            </a>
          )}
        </div>
      </section>
      <ReferenceSubmissionModal
        open={isOpen}
        returnFocusRef={triggerRef}
        onClose={handleClose}
        onSubmitted={handleSubmitted}
      />
      <AnalyzeHomeCommonAnalysisModal
        open={isCommonOpen}
        returnFocusRef={commonTriggerRef}
        onClose={handleCommonClose}
        onSubmitted={handleCommonSubmitted}
      />
    </>
  )
}
