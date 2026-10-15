'use client'

import { useState, type FormEvent, type RefObject } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { PlanAccessNotice } from '@/components/errors/PlanAccessNotice'
import { resolveAppError } from '@/lib/errors/appError'
import { useReferenceCategories, useReferenceSubmission } from '../hooks/useReferenceIntelligence'
import { parseReferenceSubmission, TIKTOK_SUBMISSION_PAUSED } from '../lib/referenceSubmission'
import { ReferenceCategorySelector } from './ReferenceCategorySelector'

export interface ReferenceSubmissionInitialValues {
  sourceUrl?: string
  title?: string
  categoryIds?: string[]
  memo?: string | null
}

export interface ReferenceSubmissionFormProps {
  initialValues?: ReferenceSubmissionInitialValues
  onSubmitted: (referenceAnalysisId: string) => void
  onSubmittingChange?: (isSubmitting: boolean) => void
  firstInputRef?: RefObject<HTMLInputElement | null>
  submitLabel?: string
  className?: string
}

export function ReferenceSubmissionForm({
  initialValues,
  onSubmitted,
  onSubmittingChange,
  firstInputRef,
  submitLabel = '레퍼런스 분석',
  className,
}: ReferenceSubmissionFormProps) {
  const [sourceUrl, setSourceUrl] = useState(initialValues?.sourceUrl ?? '')
  const [title, setTitle] = useState(initialValues?.title ?? '')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(initialValues?.categoryIds ?? [])
  const [memo, setMemo] = useState(initialValues?.memo ?? '')
  const [isAdditionalInfoOpen, setIsAdditionalInfoOpen] = useState(false)
  const [isCategoryOpen, setIsCategoryOpen] = useState(false)
  const shouldReduceMotion = useReducedMotion() === true
  const [validationError, setValidationError] = useState<string | null>(null)
  const { isSubmitting, error: submitError, submit } = useReferenceSubmission()
  const resolvedSubmitError = submitError ? resolveAppError({ body: submitError }) : null
  const planDenied = resolvedSubmitError?.kind === 'beta_trial_exhausted' || resolvedSubmitError?.kind === 'pro_subscription_required'
  const retryMessage = resolvedSubmitError?.kind === 'plan_access_pending' || resolvedSubmitError?.kind === 'plan_operation_conflict'
    ? resolvedSubmitError.message
    : submitError
  const { categories, isLoading: isCategoriesLoading, error: categoriesError, createCategory } = useReferenceCategories()

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = parseReferenceSubmission({ sourceUrl, title, categoryIds: selectedCategoryIds, memo })
    if (parsed.error || !parsed.data) {
      setValidationError(parsed.error)
      return
    }

    setValidationError(null)
    onSubmittingChange?.(true)
    try {
      const response = await submit(parsed.data)
      if (response) onSubmitted(response.referenceAnalysisId)
    } finally {
      onSubmittingChange?.(false)
    }
  }

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((current) => current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId])
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-busy={isSubmitting}
      className={className ?? 'grid gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-6'}
    >
      <label className="font-13-md text-white/70">
        레퍼런스 URL <span aria-hidden="true" className="text-orange-400">*</span>
        <input
          ref={firstInputRef}
          value={sourceUrl}
          onChange={(event) => setSourceUrl(event.target.value)}
          className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none"
          placeholder={TIKTOK_SUBMISSION_PAUSED
            ? 'YouTube Shorts, Instagram Reels, TikTok URL (현재 틱톡은 불가능해요)'
            : 'YouTube Shorts, Instagram Reels, TikTok URL'}
          required
        />
      </label>
      <div className="rounded-xl border border-white/10 bg-white/[0.02]">
        <button
          type="button"
          aria-expanded={isAdditionalInfoOpen}
          onClick={() => setIsAdditionalInfoOpen((current) => !current)}
          className="flex w-full items-center justify-between px-4 py-3 font-13-md text-white/70 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          추가 정보 - 제목, 카테고리, 메모
          <ChevronDown aria-hidden="true" size={16} className={isAdditionalInfoOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
        </button>
        <AnimatePresence initial={false}>
          {isAdditionalInfoOpen && (
            <motion.div
              initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: 'easeOut' }}
              className={isCategoryOpen ? 'overflow-visible' : 'overflow-hidden'}
            >
              <div className="grid gap-3 border-t border-white/10 px-4 pb-4 pt-3">
                <label className="block font-13-md text-white/70">
                  <span className="flex items-baseline gap-2">
                    제목
                    <span aria-hidden="true" className="text-[12px] leading-none text-white/40">프로젝트 목록에 표시돼요</span>
                  </span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none"
                    placeholder="레퍼런스 이름"
                  />
                  <span className="mt-2 block text-[12px] leading-relaxed text-white/40">
                    비워두면 원본 제목·설명의 첫 줄을 사용해요. 직접 입력한 제목이 우선해요.
                  </span>
                </label>
                <ReferenceCategorySelector
                  categories={categories}
                  isLoading={isCategoriesLoading}
                  error={categoriesError}
                  selectedCategoryIds={selectedCategoryIds}
                  onToggleCategory={toggleCategory}
                  onCreateCategory={createCategory}
                  labelHint="프로젝트를 분류하고 필터링해요"
                  onOpenChange={setIsCategoryOpen}
                />
                <label className="block font-13-md text-white/70">
                  <span className="flex items-baseline gap-2">
                    메모
                    <span aria-hidden="true" className="text-[12px] leading-none text-white/40">프로젝트 목록에 함께 표시돼요</span>
                  </span>
                  <textarea
                    value={memo}
                    onChange={(event) => setMemo(event.target.value)}
                    className="mt-2 min-h-20 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-white outline-none"
                  />
                </label>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-2 rounded-xl bg-highlight px-4 py-3 font-14-bd text-black disabled:opacity-50"
      >
        {isSubmitting ? '분석 요청 중…' : submitLabel}
      </button>
      {validationError && <p role="alert" className="font-13-rg text-red-200">{validationError}</p>}
      {submitError && (planDenied
        ? <PlanAccessNotice proRequired={resolvedSubmitError?.kind === 'pro_subscription_required'} />
        : <p role="alert" className="font-13-rg text-red-200">{retryMessage}</p>)}
    </form>
  )
}
