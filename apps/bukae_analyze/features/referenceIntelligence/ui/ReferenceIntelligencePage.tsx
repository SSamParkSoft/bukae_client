'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { PageTitle } from '@/components/page/PageTitle'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { isMobileBrowser } from '@/lib/device/mobileBrowser'
import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'
import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { useReferenceCategories, useReferenceHistory, useReferenceIntelligence, useReferenceSubmission } from '../hooks/useReferenceIntelligence'
import { parseReferenceSubmission } from '../lib/referenceSubmission'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'
import { ReferenceCategorySelector } from './ReferenceCategorySelector'
import { ReferenceHistorySelector } from './ReferenceHistorySelector'
import { ReferenceIndividualView } from './ReferenceIndividualView'
import { ReferenceMobileStatus } from './ReferenceMobileStatus'

const REFERENCE_IN_PROGRESS_STATUSES = new Set<ReferenceAnalysisStatus>([
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
])

const REFERENCE_STATUS_STAGE_LABELS: Partial<Record<ReferenceAnalysisStatus, string>> = {
  QUEUED: '분석 요청을 접수하고 있어요.',
  METADATA_PENDING: '영상 정보를 확인하고 있어요.',
  ANALYZING: '영상의 흐름을 분석하고 있어요.',
  PERSISTING: '분석 결과를 저장하고 있어요.',
}

function OtherReferenceAnalysisLink() {
  return (
    <Link
      href="/reference"
      className="inline-flex items-center justify-center rounded-xl border border-white/20 px-4 py-3 font-14-md text-white transition-colors hover:border-highlight/60 hover:text-highlight"
    >
      다른 레퍼런스 분석하기
    </Link>
  )
}

function ReferenceAnalysisPendingPanel({ stageLabel }: { stageLabel: string }) {
  return (
    <div className="relative min-h-[360px]">
      <AnalysisLoadingOverlay
        visible
        label="레퍼런스 분석을 진행하고 있어요."
        stageLabel={stageLabel}
      />
      <div className="relative z-[60] flex min-h-[360px] items-end justify-center pb-6">
        <OtherReferenceAnalysisLink />
      </div>
    </div>
  )
}

export function ReferenceIntelligencePage() {
  const searchParams = useSearchParams()
  const requestedId = searchParams.get('referenceAnalysisId') ?? searchParams.get('analysisId')
  const [sourceUrl, setSourceUrl] = useState('')
  const [title, setTitle] = useState('')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [memo, setMemo] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>(requestedId ? [requestedId] : [])
  const [plan] = useState<'BETA' | 'PRO'>('PRO')
  const [retryAnalysisId, setRetryAnalysisId] = useState<string | null | undefined>(undefined)
  const [isMobile, setIsMobile] = useState(false)
  const { isSubmitting, submitted, error: submitError, submit } = useReferenceSubmission()
  const { categories, isLoading: isCategoriesLoading, error: categoriesError, createCategory } = useReferenceCategories()
  const analysisId = retryAnalysisId !== undefined
    ? retryAnalysisId
    : submitted?.referenceAnalysisId ?? requestedId
  const { status, result, error } = useReferenceIntelligence(analysisId)
  const { history, isLoading: isHistoryLoading } = useReferenceHistory()
  const historyItems = useMemo(() => history?.items ?? [], [history])

  useEffect(() => {
    const syncMobileState = () => setIsMobile(isMobileBrowser())
    syncMobileState()
    window.addEventListener('resize', syncMobileState)
    return () => window.removeEventListener('resize', syncMobileState)
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = parseReferenceSubmission({ sourceUrl, title, categoryIds: selectedCategoryIds, memo })
    if (parsed.error || !parsed.data) {
      setValidationError(parsed.error)
      return
    }
    setValidationError(null)
    const response = await submit(parsed.data)
    if (response) setRetryAnalysisId(response.referenceAnalysisId)
  }

  const handleRetry = (item: ReferenceHistoryItem) => {
    setRetryAnalysisId(null)
    setSourceUrl(item.sourceUrl)
    setTitle(item.title)
    setSelectedCategoryIds([])
    setMemo('')
    setValidationError(null)
  }

  const isPolling = Boolean(status && REFERENCE_IN_PROGRESS_STATUSES.has(status.status))
  const isSubmittingInitialRequest = isSubmitting && !analysisId

  return (
    <div className="mx-auto w-full max-w-[1296px] space-y-8 px-8 py-10">
      <PageTitle title="레퍼런스 인텔리전스" description="영상 하나의 흐름부터 레퍼런스 간 공통 패턴까지 살펴보세요." />
      {!analysisId && (
        <form onSubmit={handleSubmit} className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
          <label className="font-13-md text-white/70">레퍼런스 URL<input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none" placeholder="YouTube Shorts, Instagram Reels, TikTok URL" required /></label>
          <label className="font-13-md text-white/70">제목<input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-white outline-none" placeholder="레퍼런스 이름" /></label>
          <ReferenceCategorySelector
            categories={categories}
            isLoading={isCategoriesLoading}
            error={categoriesError}
            selectedCategoryIds={selectedCategoryIds}
            onToggleCategory={(categoryId) => setSelectedCategoryIds((current) => current.includes(categoryId) ? current.filter((id) => id !== categoryId) : [...current, categoryId])}
            onCreateCategory={createCategory}
          />
          <label className="font-13-md text-white/70">메모<textarea value={memo} onChange={(event) => setMemo(event.target.value)} className="mt-2 min-h-20 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-white outline-none" /></label>
          <button type="submit" disabled={isSubmitting || isCategoriesLoading || Boolean(categoriesError) || categories.length === 0} className="mt-2 rounded-xl bg-highlight px-4 py-3 font-14-bd text-black disabled:opacity-50">{isSubmitting ? '분석 요청 중…' : '레퍼런스 분석 시작'}</button>
          {validationError && <p role="alert" className="font-13-rg text-red-200">{validationError}</p>}
          {submitError && <p role="alert" className="font-13-rg text-red-200">{submitError}</p>}
        </form>
      )}
      {isSubmittingInitialRequest ? (
        <ReferenceAnalysisPendingPanel stageLabel="분석 요청을 접수하고 있어요." />
      ) : null}
      {isPolling ? (
        <ReferenceAnalysisPendingPanel stageLabel={status ? REFERENCE_STATUS_STAGE_LABELS[status.status] ?? '분석 상태를 확인하고 있어요.' : '분석 상태를 확인하고 있어요.'} />
      ) : null}
      {status && !isPolling && analysisId ? (
        <div className="space-y-3">
          <ReferenceMobileStatus
            status={status.status}
            failure={status.failure}
            isMobile={isMobile}
            referenceAnalysisId={analysisId}
          />
          <OtherReferenceAnalysisLink />
        </div>
      ) : null}
      {Boolean(error) && <p role="alert" className="font-14-rg text-red-200">분석 상태를 확인하지 못했습니다.</p>}
      {result && analysisId && !isMobile ? <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]"><ReferenceIndividualView result={result} /><ReferenceActionSidebar referenceAnalysisId={analysisId} /></div> : null}
      {!isMobile && !result && !isHistoryLoading && historyItems.length > 0 && (
        <ReferenceHistorySelector
          items={historyItems.map((item) => ({ ...item, title: item.title ?? '제목 없는 레퍼런스' }))}
          plan={plan}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          onRetry={handleRetry}
        />
      )}
    </div>
  )
}
