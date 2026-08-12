'use client'

import { useState, type FormEvent, type RefObject } from 'react'
import { useReferenceCategories, useReferenceSubmission } from '../hooks/useReferenceIntelligence'
import { parseReferenceSubmission } from '../lib/referenceSubmission'
import { ReferenceCategorySelector } from './ReferenceCategorySelector'

export interface ReferenceSubmissionInitialValues {
  sourceUrl?: string
  title?: string
  categoryIds?: string[]
  memo?: string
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
  submitLabel = '레퍼런스 분석 시작',
  className,
}: ReferenceSubmissionFormProps) {
  const [sourceUrl, setSourceUrl] = useState(initialValues?.sourceUrl ?? '')
  const [title, setTitle] = useState(initialValues?.title ?? '')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(initialValues?.categoryIds ?? [])
  const [memo, setMemo] = useState(initialValues?.memo ?? '')
  const [validationError, setValidationError] = useState<string | null>(null)
  const { isSubmitting, error: submitError, submit } = useReferenceSubmission()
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
        레퍼런스 URL
        <input
          ref={firstInputRef}
          value={sourceUrl}
          onChange={(event) => setSourceUrl(event.target.value)}
          className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none"
          placeholder="YouTube Shorts, Instagram Reels, TikTok URL"
          required
        />
      </label>
      <label className="font-13-md text-white/70">
        제목
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none"
          placeholder="레퍼런스 이름"
        />
      </label>
      <ReferenceCategorySelector
        categories={categories}
        isLoading={isCategoriesLoading}
        error={categoriesError}
        selectedCategoryIds={selectedCategoryIds}
        onToggleCategory={toggleCategory}
        onCreateCategory={createCategory}
      />
      <label className="font-13-md text-white/70">
        메모
        <textarea
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
          className="mt-2 min-h-20 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-white outline-none"
        />
      </label>
      <button
        type="submit"
        disabled={isSubmitting || isCategoriesLoading || Boolean(categoriesError) || categories.length === 0}
        className="mt-2 rounded-xl bg-highlight px-4 py-3 font-14-bd text-black disabled:opacity-50"
      >
        {isSubmitting ? '분석 요청 중…' : submitLabel}
      </button>
      {validationError && <p role="alert" className="font-13-rg text-red-200">{validationError}</p>}
      {submitError && <p role="alert" className="font-13-rg text-red-200">{submitError}</p>}
    </form>
  )
}
