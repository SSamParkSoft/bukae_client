'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { ReferenceSubmissionModal } from '@/features/referenceIntelligence/ui/ReferenceSubmissionModal'

export function AnalyzeHomeBenchmarkSubmission() {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const handleClose = useCallback(() => setIsOpen(false), [])
  const handleSubmitted = useCallback((referenceAnalysisId: string) => {
    setIsOpen(false)
    router.push(`/reference?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`)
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
          type="button"
          disabled
          aria-label="공통 분석 시작하기 준비 중"
          className="cursor-not-allowed rounded-2xl border border-white/15 bg-white/[0.04] px-5 py-4 text-center font-14-bd text-white/40"
        >
          공통 분석 시작하기
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 font-12-md text-white/55">
        <span className="text-white/35">SUPPORTED</span>
        <span className="inline-flex items-center gap-1.5"><YouTubeShortsIcon />YouTube Shorts</span>
        <span className="inline-flex items-center gap-1.5"><InstagramIcon />Instagram Reels</span>
        <span className="inline-flex items-center gap-1.5"><TikTokIcon />TikTok Shorts</span>
      </div>
      <ReferenceSubmissionModal
        open={isOpen}
        returnFocusRef={triggerRef}
        onClose={handleClose}
        onSubmitted={handleSubmitted}
      />
    </>
  )
}
