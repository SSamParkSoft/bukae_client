'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { PageTitle } from '@/components/page/PageTitle'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { isMobileBrowser } from '@/lib/device/mobileBrowser'
import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'
import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { useReferenceHistory, useReferenceIntelligence } from '../hooks/useReferenceIntelligence'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'
import { ReferenceHistorySelector } from './ReferenceHistorySelector'
import { ReferenceIndividualView } from './ReferenceIndividualView'
import { ReferenceMobileStatus } from './ReferenceMobileStatus'
import { ReferenceSubmissionForm, type ReferenceSubmissionInitialValues } from './ReferenceSubmissionForm'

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
  const [selectedIds, setSelectedIds] = useState<string[]>(requestedId ? [requestedId] : [])
  const [plan] = useState<'BETA' | 'PRO'>('PRO')
  const [retryAnalysisId, setRetryAnalysisId] = useState<string | null | undefined>(undefined)
  const [retryDraft, setRetryDraft] = useState<ReferenceSubmissionInitialValues | undefined>(undefined)
  const [formInstanceKey, setFormInstanceKey] = useState(0)
  const [isMobile, setIsMobile] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const analysisId = retryAnalysisId !== undefined
    ? retryAnalysisId
    : requestedId
  const { status, result, error } = useReferenceIntelligence(analysisId)
  const { history, isLoading: isHistoryLoading } = useReferenceHistory()
  const historyItems = useMemo(() => history?.items ?? [], [history])

  useEffect(() => {
    const syncMobileState = () => setIsMobile(isMobileBrowser())
    syncMobileState()
    window.addEventListener('resize', syncMobileState)
    return () => window.removeEventListener('resize', syncMobileState)
  }, [])

  const handleRetry = (item: ReferenceHistoryItem) => {
    setRetryAnalysisId(null)
    setRetryDraft({ sourceUrl: item.sourceUrl, title: item.title, categoryIds: [], memo: '' })
    setFormInstanceKey((current) => current + 1)
  }

  const isPolling = Boolean(status && REFERENCE_IN_PROGRESS_STATUSES.has(status.status))
  const isSubmittingInitialRequest = isSubmitting && !analysisId

  return (
    <div className="mx-auto w-full max-w-[1296px] space-y-8 px-8 py-10">
      <PageTitle title="레퍼런스 인텔리전스" description="영상 하나의 흐름부터 레퍼런스 간 공통 패턴까지 살펴보세요." />
      {!analysisId && (
        <ReferenceSubmissionForm
          key={formInstanceKey}
          initialValues={retryDraft}
          onSubmitted={(referenceAnalysisId) => setRetryAnalysisId(referenceAnalysisId)}
          onSubmittingChange={setIsSubmitting}
        />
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
