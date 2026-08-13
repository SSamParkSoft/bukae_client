'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { ReferenceSubmissionModal } from '@/features/referenceIntelligence/ui/ReferenceSubmissionModal'

function GeminiMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <defs>
        <linearGradient id="gemini-mark-gradient" x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8AB4F8" />
          <stop offset="0.5" stopColor="#C58AF9" />
          <stop offset="1" stopColor="#F28B82" />
        </linearGradient>
      </defs>
      <path fill="url(#gemini-mark-gradient)" d="M12 2c.7 5.2 3.2 7.8 8 8-.7.1-1.3.2-1.9.4-3.6 1.1-5.5 3.9-6.1 8.6-.7-5.2-3.2-7.8-8-8 .7-.1 1.3-.2 1.9-.4C9.5 9.5 11.4 6.7 12 2Z" />
    </svg>
  )
}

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
      <div className="flex w-full max-w-[720px] flex-wrap items-center justify-between gap-3 font-12-md text-white/55 max-sm:justify-center">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <span className="text-white/35">SUPPORTED</span>
          <span className="inline-flex items-center gap-1.5"><YouTubeShortsIcon />YouTube Shorts</span>
          <span className="inline-flex items-center gap-1.5"><InstagramIcon />Instagram Reels</span>
          <span className="inline-flex items-center gap-1.5"><TikTokIcon />TikTok Shorts</span>
        </div>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-white/45">
          <span className="text-white/35">POWERED BY</span>
          <GeminiMark />
          GEMINI
        </span>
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
