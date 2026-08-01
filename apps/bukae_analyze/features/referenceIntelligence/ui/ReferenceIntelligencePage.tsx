'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { PageTitle } from '@/components/page/PageTitle'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { isMobileBrowser } from '@/lib/device/mobileBrowser'
import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'
import type { ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import { useCommonReferenceIntelligence, useReferenceHistory, useReferenceIntelligence } from '../hooks/useReferenceIntelligence'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'
import { ReferenceHistorySelector } from './ReferenceHistorySelector'
import { ReferenceIndividualView } from './ReferenceIndividualView'
import { ReferenceCommonView } from './ReferenceCommonView'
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

const COMMON_STATUS_STAGE_LABELS = {
  QUEUED: '공통 분석 요청을 접수하고 있어요.',
  ANALYZING: '공통 패턴을 분석하고 있어요.',
  PERSISTING: '공통 분석 결과를 저장하고 있어요.',
} as const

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
  const commonAnalysisId = searchParams.get('commonAnalysisId')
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
  const { status: commonStatus, result: commonResult, thumbnailMosaic, error: commonError } = useCommonReferenceIntelligence(commonAnalysisId)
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
  const isCommonPolling = Boolean(commonStatus && ['QUEUED', 'ANALYZING', 'PERSISTING'].includes(commonStatus.status))
  const isSubmittingInitialRequest = isSubmitting && !analysisId

  return (
    <div className="mx-auto w-full max-w-[1296px] space-y-8 px-8 py-10">
      <PageTitle title="레퍼런스 인텔리전스" description="영상 하나의 흐름부터 레퍼런스 간 공통 패턴까지 살펴보세요." />
      {!analysisId && !commonAnalysisId && (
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
      {isCommonPolling ? (
        <ReferenceAnalysisPendingPanel stageLabel={commonStatus ? COMMON_STATUS_STAGE_LABELS[commonStatus.status as keyof typeof COMMON_STATUS_STAGE_LABELS] ?? '공통 분석 상태를 확인하고 있어요.' : '공통 분석 상태를 확인하고 있어요.'} />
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
      {Boolean(commonError) && <p role="alert" className="font-14-rg text-red-200">공통 분석 상태를 확인하지 못했습니다.</p>}
      {commonStatus && !isCommonPolling && commonAnalysisId && commonStatus.status !== 'COMPLETED' ? <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">공통 분석을 완료하지 못했습니다{commonStatus.failure ? ` · ${commonStatus.failure}` : ''}</p> : null}
      {commonResult && commonAnalysisId && !isMobile ? <ReferenceCommonView result={commonResult} thumbnailMosaic={thumbnailMosaic} /> : null}
      {commonResult && commonAnalysisId && isMobile ? <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] p-4 font-14-md text-white/75">공통 분석 결과는 PC 웹에서 확인해주세요.</p> : null}
      {result && analysisId && !isMobile ? <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]"><ReferenceIndividualView result={result} /><ReferenceActionSidebar referenceAnalysisId={analysisId} /></div> : null}
      {!isMobile && !analysisId && !commonAnalysisId && !result && !commonResult && !isHistoryLoading && historyItems.length > 0 && (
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
