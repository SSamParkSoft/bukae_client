'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import { useReferenceHistory } from '@/features/referenceIntelligence/hooks/useReferenceIntelligence'
import { isValidCommonSelection } from '@/features/referenceIntelligence/lib/selection'
import { ReferenceHistorySelector } from '@/features/referenceIntelligence/ui/ReferenceHistorySelector'
import { createCommonHistory } from '@/lib/services/history'

export interface AnalyzeHomeCommonAnalysisModalProps {
  open: boolean
  returnFocusRef: RefObject<HTMLElement | null>
  onClose: () => void
  onSubmitted: (commonAnalysisId: string) => void
}

const MOTION_DURATION_SECONDS = 0.2

function CommonAnalysisDialog({
  returnFocusRef,
  onClose,
  onSubmitted,
}: Omit<AnalyzeHomeCommonAnalysisModalProps, 'open'>) {
  const { history, isLoading, error: historyError } = useReferenceHistory()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<unknown>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const shouldReduceMotion = useReducedMotion() === true
  const completedItems = useMemo(
    () => (history?.items ?? []).filter((item) => item.status === 'COMPLETED'),
    [history],
  )
  const canSubmit = isValidCommonSelection(selectedIds.length, 'PRO')

  const handleClose = useCallback(() => {
    if (!isSubmitting) onClose()
  }, [isSubmitting, onClose])

  const dialogRef = useDialogFocus({
    open: true,
    onClose: handleClose,
    returnFocusRef,
    initialFocusRef: closeButtonRef,
  })

  const handleSubmit = async () => {
    if (!canSubmit || isSubmitting) return
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const response = await createCommonHistory({
        items: selectedIds.map((itemId) => ({ itemType: 'REFERENCE', itemId })),
        title: null,
      })
      onSubmitted(response.commonAnalysisId)
    } catch (nextError) {
      setSubmitError(nextError)
    } finally {
      setIsSubmitting(false)
    }
  }

  const transition = {
    duration: shouldReduceMotion ? 0 : MOTION_DURATION_SECONDS,
    ease: 'easeOut' as const,
  }

  return (
    <motion.div
      data-testid="home-common-analysis-modal-backdrop"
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
        aria-labelledby="home-common-analysis-dialog-title"
        aria-describedby="home-common-analysis-dialog-description"
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-[720px] flex-col overflow-y-auto rounded-2xl border border-white/10 bg-brand/95 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong sm:max-h-[calc(100vh-4rem)] sm:p-6"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={transition}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 id="home-common-analysis-dialog-title" className="font-22-md text-white">공통 분석 시작</h2>
            <p id="home-common-analysis-dialog-description" className="mt-2 font-14-rg text-white/60">완료된 레퍼런스 분석을 2~5개 선택해주세요.</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="공통 분석 모달 닫기"
            disabled={isSubmitting}
            onClick={handleClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X aria-hidden size={18} strokeWidth={1.8} />
          </button>
        </div>

        {isLoading ? <p role="status" className="font-14-rg text-white/60">완료된 레퍼런스 분석을 불러오는 중입니다.</p> : null}
        {!isLoading && historyError ? <p role="alert" className="font-14-rg text-red-200">레퍼런스 분석 기록을 불러오지 못했습니다.</p> : null}
        {!isLoading && !historyError && completedItems.length === 0 ? <p role="status" className="font-14-rg text-white/60">공통 분석에 사용할 완료된 레퍼런스 분석이 아직 없어요.</p> : null}
        {!isLoading && !historyError && completedItems.length > 0 ? (
          <ReferenceHistorySelector
            items={completedItems}
            plan="PRO"
            selectedIds={selectedIds}
            onChange={setSelectedIds}
          />
        ) : null}
        {submitError ? <p role="alert" className="mt-4 font-14-rg text-red-200">공통 분석을 시작하지 못했습니다. 다시 시도해주세요.</p> : null}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            disabled={!canSubmit || isSubmitting}
            onClick={() => void handleSubmit()}
            className="rounded-xl border border-highlight/40 bg-highlight/10 px-4 py-3 font-14-md text-highlight transition-colors hover:bg-highlight/20 disabled:cursor-not-allowed disabled:opacity-35"
          >
            {isSubmitting ? '공통 분석 시작 중' : '공통 분석 시작하기'}
          </button>
        </div>
      </motion.section>
    </motion.div>
  )
}

export function AnalyzeHomeCommonAnalysisModal({ open, returnFocusRef, onClose, onSubmitted }: AnalyzeHomeCommonAnalysisModalProps) {
  return (
    <ModalPortal>
      <AnimatePresence initial={false}>
        {open ? <CommonAnalysisDialog returnFocusRef={returnFocusRef} onClose={onClose} onSubmitted={onSubmitted} /> : null}
      </AnimatePresence>
    </ModalPortal>
  )
}
