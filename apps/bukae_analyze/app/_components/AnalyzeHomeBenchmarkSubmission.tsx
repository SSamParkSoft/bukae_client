'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { InstagramIcon, TikTokIcon, YouTubeShortsIcon } from '@/components/platform/PlatformIcons'
import { ReferenceSubmissionModal } from '@/features/referenceIntelligence/ui/ReferenceSubmissionModal'

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path fill="#4285F4" d="M21.6 12.23c0-.73-.07-1.44-.2-2.12H12v4.02h5.38a4.6 4.6 0 0 1-1.99 3.02v2.61h3.36c1.97-1.8 2.85-4.47 2.85-7.53Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.96-.88 6.62-2.24l-3.36-2.61c-.93.62-2.12.99-3.26.99-2.6 0-4.8-1.74-5.58-4.09H3v2.7A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.42 14.05A5.97 5.97 0 0 1 6.1 12c0-.7.12-1.38.32-2.05v-2.7H3A10 10 0 0 0 3 16.75l3.42-2.7Z" />
      <path fill="#EA4335" d="M12 5.86c1.47 0 2.79.5 3.82 1.49l2.86-2.84C16.96 2.9 14.7 2 12 2A10 10 0 0 0 3 7.25l3.42 2.7C7.2 7.6 9.4 5.86 12 5.86Z" />
    </svg>
  )
}

const platformCardClassName = 'flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-13-md text-white/75 transition-all hover:border-highlight/50 hover:bg-highlight/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight'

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
      <section aria-label="지원 플랫폼" className="w-full max-w-[640px]">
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
        <div className="mt-3 flex justify-center sm:justify-end">
          <span className="inline-flex items-center gap-3 whitespace-nowrap font-12-md text-white/45">
            <span className="text-white/35">POWERED BY</span>
            <GoogleMark />
            GEMINI
          </span>
        </div>
      </section>
      <ReferenceSubmissionModal
        open={isOpen}
        returnFocusRef={triggerRef}
        onClose={handleClose}
        onSubmitted={handleSubmitted}
      />
    </>
  )
}
