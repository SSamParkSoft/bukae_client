'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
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
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      className="block rounded-2xl border border-highlight/40 bg-highlight/10 px-5 py-4 text-center font-14-bd text-highlight transition-colors hover:bg-highlight/20"
      >
        레퍼런스 인텔리전스로 분석 시작하기
      </button>
      <ReferenceSubmissionModal
        open={isOpen}
        returnFocusRef={triggerRef}
        onClose={handleClose}
        onSubmitted={handleSubmitted}
      />
    </>
  )
}
