'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useRef, useState, type RefObject } from 'react'
import { CircleHelp, X } from 'lucide-react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import { ReferenceSubmissionForm } from './ReferenceSubmissionForm'

export interface ReferenceSubmissionModalProps {
  open: boolean
  returnFocusRef: RefObject<HTMLElement | null>
  onClose: () => void
  onSubmitted: (referenceAnalysisId: string) => void
}

const MOTION_DURATION_SECONDS = 0.2

export function ReferenceSubmissionModal({
  open,
  returnFocusRef,
  onClose,
  onSubmitted,
}: ReferenceSubmissionModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isSubmittingRef = useRef(false)
  const firstInputRef = useRef<HTMLInputElement>(null)
  const shouldReduceMotion = useReducedMotion() === true

  const handleSubmittingChange = useCallback((nextIsSubmitting: boolean) => {
    isSubmittingRef.current = nextIsSubmitting
    setIsSubmitting(nextIsSubmitting)
  }, [])

  const handleClose = useCallback(() => {
    if (isSubmittingRef.current) return
    onClose()
  }, [onClose])

  const dialogRef = useDialogFocus({
    open,
    onClose: handleClose,
    returnFocusRef,
    initialFocusRef: firstInputRef,
  })

  const transition = {
    duration: shouldReduceMotion ? 0 : MOTION_DURATION_SECONDS,
    ease: 'easeOut' as const,
  }

  return (
    <ModalPortal>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            data-testid="reference-submission-modal-backdrop"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-brand/70 px-3 py-6 backdrop-blur-[6px] sm:px-5 sm:py-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
            onMouseDown={(event) => {
              if (!isSubmitting && event.target === event.currentTarget) handleClose()
            }}
          >
            <motion.section
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="reference-submission-dialog-title"
              aria-describedby="reference-submission-dialog-description"
              className="flex max-h-[calc(100dvh-3rem)] w-full max-w-[720px] flex-col overflow-y-auto rounded-2xl border border-white/10 bg-brand/95 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong sm:max-h-[calc(100vh-4rem)] sm:p-6"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={transition}
            >
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 id="reference-submission-dialog-title" className="font-22-md text-white">
                      레퍼런스 분석 시작
                    </h2>
                    <div className="group relative mt-[6px]">
                      <button
                        type="button"
                        aria-label="레퍼런스 분석 크레딧 안내"
                        className="inline-flex size-5 items-center justify-center rounded-full text-white/45 transition-colors hover:text-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
                      >
                        <CircleHelp aria-hidden size={17} strokeWidth={1.8} />
                      </button>
                      <div role="tooltip" className="pointer-events-none absolute left-0 top-full z-10 mt-2 w-64 rounded-xl border border-white/10 bg-[#202020] p-3 opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <p className="font-13-bd text-white">영상 길이별 분석 크레딧</p>
                        <table className="mt-2 w-full text-left font-12-rg text-white/70">
                          <tbody>
                            <tr><th scope="row" className="py-1 font-12-rg">1분 이하</th><td className="py-1 text-right text-highlight">200 크레딧</td></tr>
                            <tr><th scope="row" className="py-1 font-12-rg">2분 이하</th><td className="py-1 text-right text-highlight">250 크레딧</td></tr>
                            <tr><th scope="row" className="py-1 font-12-rg">3분 이하</th><td className="py-1 text-right text-highlight">300 크레딧</td></tr>
                          </tbody>
                        </table>
                        <p className="mt-2 border-t border-white/10 pt-2 font-12-rg text-white/55">3분 초과 영상은 분석할 수 없어요.</p>
                      </div>
                    </div>
                  </div>
                  <p id="reference-submission-dialog-description" className="mt-2 font-13-rg text-white/60">
                    분석할 레퍼런스의 정보를 입력해주세요.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="레퍼런스 분석 모달 닫기"
                  disabled={isSubmitting}
                  onClick={handleClose}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <X aria-hidden size={18} strokeWidth={1.8} />
                </button>
              </div>
              <ReferenceSubmissionForm
                firstInputRef={firstInputRef}
                onSubmittingChange={handleSubmittingChange}
                onSubmitted={onSubmitted}
                className="grid gap-3"
              />
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </ModalPortal>
  )
}
