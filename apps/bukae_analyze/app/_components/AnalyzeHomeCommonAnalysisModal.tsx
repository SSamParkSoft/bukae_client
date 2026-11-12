'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import { useCallback, useRef, useState, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ModalPortal } from '@/components/overlay/ModalPortal'
import { ProFeatureDialog } from '@/features/plan/ui/ProFeatureDialog'
import { resolveAppError } from '@/lib/errors/appError'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import { CommonAnalysisHistoryGallery } from '@/features/projectHistory/ui/CommonAnalysisHistoryGallery'
import type { ReferenceIdeationSourceSelection } from '@/lib/types/domain/referenceIdeation'
import { createReferenceIdeation } from '@/lib/services/referenceIdeation'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import { refreshProjectHistoryAfterCreate } from '@/lib/services/historyQuery'
import { useAuthStore } from '@/store/useAuthStore'

export interface AnalyzeHomeCommonAnalysisModalProps {
  open: boolean
  returnFocusRef: RefObject<HTMLElement | null>
  onClose: () => void
  onSubmitted: (referenceIdeationId: string) => void
}

const MOTION_DURATION_SECONDS = 0.2

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `reference-ideation-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function CommonAnalysisDialog({
  returnFocusRef,
  onClose,
  onSubmitted,
}: Omit<AnalyzeHomeCommonAnalysisModalProps, 'open'>) {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedSources, setSelectedSources] = useState<ReferenceIdeationSourceSelection[]>([])
  const [isSelectionEligible, setIsSelectionEligible] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<unknown>(null)
  const [resumeSelectionFocus, setResumeSelectionFocus] = useState(false)
  const isSubmittingRef = useRef(false)
  const selectionSignatureRef = useRef('')
  const idempotencyKeyRef = useRef<string | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const submitButtonRef = useRef<HTMLButtonElement>(null)
  const shouldReduceMotion = useReducedMotion() === true
  const queryClient = useQueryClient()
  const userId = useAuthStore((auth) => auth.user?.id ?? null)
  const submitErrorKind = submitError ? resolveAppError(submitError).kind : null
  const planRequired = submitErrorKind === 'beta_trial_exhausted' || submitErrorKind === 'pro_subscription_required'

  const handleClose = useCallback(() => {
    if (!isSubmitting) onClose()
  }, [isSubmitting, onClose])

  const dialogRef = useDialogFocus({
    open: !planRequired,
    onClose: handleClose,
    returnFocusRef,
    initialFocusRef: resumeSelectionFocus ? submitButtonRef : closeButtonRef,
  })

  const handleSubmit = async () => {
    if (!isSelectionEligible || selectedSources.length !== 2 || isSubmitting || isSubmittingRef.current) return
    isSubmittingRef.current = true
    setIsSubmitting(true)
    setSubmitError(null)
    const selectionSignature = selectedSources.map(({ sourceId, referenceAnalysisId }) => `${sourceId}:${referenceAnalysisId}`).join('|')
    if (selectionSignatureRef.current !== selectionSignature || !idempotencyKeyRef.current) {
      selectionSignatureRef.current = selectionSignature
      idempotencyKeyRef.current = createIdempotencyKey()
    }
    try {
      const response = await createReferenceIdeation({ sources: selectedSources }, idempotencyKeyRef.current ?? undefined)
      void invalidateUserPlan(queryClient)
      void refreshProjectHistoryAfterCreate(queryClient, userId)
      onSubmitted(response.referenceIdeationId)
    } catch (nextError) {
      setSubmitError(nextError)
    } finally {
      isSubmittingRef.current = false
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
        aria-hidden={planRequired || undefined}
        inert={planRequired}
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-[720px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-brand/95 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)] backdrop-glass-strong sm:max-h-[calc(100vh-4rem)] sm:p-6"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={transition}
      >
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1">
          <h2 id="home-common-analysis-dialog-title" className="font-22-md text-white">기획 인사이트</h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="기획 인사이트 모달 닫기"
            disabled={isSubmitting}
            onClick={handleClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X aria-hidden size={18} strokeWidth={1.8} />
          </button>
          <div className="col-span-2 flex items-center gap-2">
            <p id="home-common-analysis-dialog-description" className="whitespace-nowrap text-[12px] font-normal leading-relaxed text-white/60 sm:text-[14px]">완료된 레퍼런스 2개를 선택해 주세요.</p>
          </div>
        </div>

        <div className="min-h-0 flex flex-1 flex-col">
          <CommonAnalysisHistoryGallery
            selectedIds={selectedIds}
            onSelectionChange={(nextIds, eligible, nextSources = []) => {
              setSelectedIds(nextIds)
              setSelectedSources(nextSources)
              setIsSelectionEligible(eligible && nextSources.length === 2)
              const nextSignature = nextSources.map(({ sourceId, referenceAnalysisId }) => `${sourceId}:${referenceAnalysisId}`).join('|')
              if (selectionSignatureRef.current && selectionSignatureRef.current !== nextSignature) idempotencyKeyRef.current = null
              if (!nextSignature) idempotencyKeyRef.current = null
            }}
          />
        </div>
        <div className="relative mt-2 flex shrink-0 flex-col">
          <div aria-hidden="true" className="pointer-events-none absolute -top-16 inset-x-0 h-[calc(100%+4rem)] bg-gradient-to-b from-transparent via-brand/55 to-brand/95 backdrop-blur-[2px] [mask-image:linear-gradient(to_bottom,transparent_0%,black_50%,black_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_50%,black_100%)]" />
          <div className="relative z-10 flex items-center justify-between pt-2">
            <p className="font-14-md text-white/60">{selectedIds.length}개 선택됨</p>
            <button
              ref={submitButtonRef}
              type="button"
              disabled={!isSelectionEligible || isSubmitting}
              onClick={() => void handleSubmit()}
              className="rounded-xl border border-highlight/40 bg-highlight/10 px-4 py-3 font-14-md text-highlight transition-colors hover:bg-highlight/20 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {isSubmitting ? '기획 인사이트 준비 중' : '기획 인사이트'}
            </button>
          </div>
          {submitError && !planRequired ? <p role="alert" className="relative z-10 mt-2 w-full font-14-rg text-red-200">기획 인사이트 요청에 실패했습니다.</p> : null}
        </div>
      </motion.section>
      <ProFeatureDialog
        open={planRequired}
        title={submitErrorKind === 'beta_trial_exhausted' ? 'Beta 체험을 모두 사용했어요' : 'Pro 구독이 필요한 기능이에요'}
        onClose={() => {
          setResumeSelectionFocus(true)
          setSubmitError(null)
        }}
        returnFocusRef={submitButtonRef}
        layerClassName="z-[110]"
      />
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
