'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { ReferenceSubmissionModal } from '@/features/referenceIntelligence/ui/ReferenceSubmissionModal'
import { AnalyzeHomeCommonAnalysisModal } from './AnalyzeHomeCommonAnalysisModal'

const platformCardClassName = 'flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-13-md text-white/75 transition-all hover:border-highlight/50 hover:bg-highlight/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'

export function AnalyzeHomeBenchmarkSubmission() {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isCommonOpen, setIsCommonOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const commonTriggerRef = useRef<HTMLButtonElement>(null)

  const handleClose = useCallback(() => setIsOpen(false), [])
  const handleSubmitted = useCallback((referenceAnalysisId: string) => {
    setIsOpen(false)
    router.push(`/reference?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`)
  }, [router])
  const handleCommonClose = useCallback(() => setIsCommonOpen(false), [])
  const handleCommonSubmitted = useCallback((referenceIdeationId: string) => {
    setIsCommonOpen(false)
    router.push(`/reference?referenceIdeationId=${encodeURIComponent(referenceIdeationId)}`)
  }, [router])

  return (
    <>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(true)}
          className="rounded-2xl border border-highlight/40 bg-highlight/10 px-5 py-4 text-center font-14-bd text-highlight transition-colors hover:bg-highlight/20"
        >
          레퍼런스 분석 시작하기
        </button>
        <button
          ref={commonTriggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isCommonOpen}
          onClick={() => setIsCommonOpen(true)}
          className="rounded-2xl border border-highlight/40 bg-highlight/10 px-5 py-4 text-center font-14-bd text-highlight transition-colors hover:bg-highlight/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          공통 분석 시작하기
        </button>
      </div>
      <section aria-label="지원 플랫폼" className="w-full max-w-[640px] px-4 sm:px-0">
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
          <a href="https://www.tiktok.com" target="_blank" rel="noopener noreferrer" className={platformCardClassName}>
            <TikTokIcon className="size-5" />
            TikTok Shorts
          </a>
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
