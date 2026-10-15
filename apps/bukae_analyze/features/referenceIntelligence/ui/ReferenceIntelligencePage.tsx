'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { PageState } from '@/components/layout/PageState'
import { isMobileBrowser } from '@/lib/device/mobileBrowser'
import type { ReferenceAnalysisStatus } from '@/lib/types/api/referenceIntelligence'
import { useCommonReferenceIntelligence, useReferenceHistory, useReferenceIntelligence } from '../hooks/useReferenceIntelligence'
import { useReferenceIdeation } from '../hooks/useReferenceIdeation'
import { ReferenceActionSidebar } from './ReferenceActionSidebar'
import { ReferenceHistorySelector } from './ReferenceHistorySelector'
import { ReferenceIndividualView } from './ReferenceIndividualView'
import { ReferenceEmbed, type ReferenceSeekRequest } from './ReferenceEmbed'
import { ReferenceCommonView } from './ReferenceCommonView'
import { ReferenceIdeationView } from './ReferenceIdeationView'
import { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'
import { referenceFailureMessage } from '@/lib/errors/referenceFailure'
import { ReferenceMobileStatus } from './ReferenceMobileStatus'
import { ReferenceSubmissionForm } from './ReferenceSubmissionForm'
import { ReferenceSubmissionModal } from './ReferenceSubmissionModal'
import { createReferencePromptProjection } from '../lib/prompt'
import type { ReferenceReportInput } from '../lib/referenceReport'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'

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
  QUEUED: '기획 인사이트 요청을 접수하고 있어요.',
  ANALYZING: '공통 패턴을 분석하고 있어요.',
  PERSISTING: '기획 인사이트 결과를 저장하고 있어요.',
} as const

const REFERENCE_ACTION_CLASS_NAME = 'inline-flex min-h-12 w-[176px] max-w-full items-center justify-center rounded-xl px-4 py-3 text-center font-14-md transition-colors'

function ReferenceAnalysisActions({
  onOpenSubmissionModal,
  triggerRef,
  showProjects = true,
}: {
  onOpenSubmissionModal: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
  showProjects?: boolean
}) {
  return (
    <div data-testid="reference-analysis-actions" className="flex flex-col items-center justify-center gap-3 sm:flex-row">
      <button
        ref={triggerRef}
        type="button"
        onClick={onOpenSubmissionModal}
        className={`${REFERENCE_ACTION_CLASS_NAME} border border-white/20 text-white hover:border-highlight/60 hover:text-highlight`}
      >
        레퍼런스 분석
      </button>
      {showProjects ? (
        <Link
          href="/projects"
          className={`${REFERENCE_ACTION_CLASS_NAME} border border-highlight/50 bg-highlight/10 text-highlight hover:bg-highlight/20`}
        >
          내 프로젝트 보기
        </Link>
      ) : null}
    </div>
  )
}

function ReferenceAnalysisPendingPanel({
  label,
  stageLabel,
  submissionModalOpen,
  onOpenSubmissionModal,
  triggerRef,
}: {
  label: string
  stageLabel: string
  submissionModalOpen: boolean
  onOpenSubmissionModal: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <div className="relative min-h-[520px]">
      <AnalysisLoadingOverlay
        visible={!submissionModalOpen}
        label={label}
        stageLabel={stageLabel}
      />
      <div className="relative z-[60] flex min-h-[520px] items-end justify-center px-4 pb-10 pt-[360px]">
        <ReferenceAnalysisActions
          onOpenSubmissionModal={onOpenSubmissionModal}
          triggerRef={triggerRef}
        />
      </div>
    </div>
  )
}

export function ReferenceIntelligencePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const requestedId = searchParams.get('referenceAnalysisId') ?? searchParams.get('analysisId')
  const commonAnalysisId = searchParams.get('commonAnalysisId')
  const referenceIdeationId = searchParams.get('referenceIdeationId')
  const [selectedIds, setSelectedIds] = useState<string[]>(requestedId ? [requestedId] : [])
  const [plan] = useState<'BETA' | 'PRO'>('PRO')
  const [isMobile, setIsMobile] = useState(false)
  const [isSubmissionModalOpen, setIsSubmissionModalOpen] = useState(false)
  const [seekRequest, setSeekRequest] = useState<ReferenceSeekRequest | null>(null)
  const submissionTriggerRef = useRef<HTMLButtonElement>(null)
  const seekRequestIdRef = useRef(0)
  const analysisId = requestedId
  const { status, result, error, refresh } = useReferenceIntelligence(analysisId)
  const { status: commonStatus, result: commonResult, sourceIds: commonSourceIds, previewSources, selectedReferences, error: commonError } = useCommonReferenceIntelligence(commonAnalysisId)
  const ideation = useReferenceIdeation(referenceIdeationId)
  const { history, isLoading: isHistoryLoading } = useReferenceHistory()
  const historyItems = useMemo(() => history?.items ?? [], [history])

  useEffect(() => {
    const syncMobileState = () => setIsMobile(isMobileBrowser())
    syncMobileState()
    window.addEventListener('resize', syncMobileState)
    return () => window.removeEventListener('resize', syncMobileState)
  }, [])

  const handleOpenSubmissionModal = useCallback(() => setIsSubmissionModalOpen(true), [])
  const handleSeek = useCallback((seconds: number) => {
    seekRequestIdRef.current += 1
    setSeekRequest({ seconds, requestId: seekRequestIdRef.current })
  }, [])
  const handleCloseSubmissionModal = useCallback(() => setIsSubmissionModalOpen(false), [])
  const handleSubmitted = useCallback((referenceAnalysisId: string) => {
    setIsSubmissionModalOpen(false)
    router.push(`/reference?referenceAnalysisId=${encodeURIComponent(referenceAnalysisId)}`)
  }, [router])

  const isPolling = Boolean(analysisId && status && REFERENCE_IN_PROGRESS_STATUSES.has(status.status))
  const isCommonPolling = Boolean(commonStatus && ['QUEUED', 'ANALYZING', 'PERSISTING'].includes(commonStatus.status))
  const completedAnalysis = status?.status === 'COMPLETED' && status.result ? toReferenceAnalysisView(status) : null
  const completedResult = completedAnalysis?.result ?? null
  const completedReportInput: ReferenceReportInput | null = status?.status === 'COMPLETED' && status.result
    ? { title: status.title, sourceUrl: status.sourceUrl, memo: status.memo, durationSec: status.durationSec, result: status.result }
    : null
  const isDesktopCompleted = Boolean(completedResult && completedAnalysis && !completedAnalysis.timestampValidationError && completedReportInput && analysisId && !isMobile)
  const isIndividualFailure = Boolean(status && ['FAILED', 'EXPIRED'].includes(status.status))
  const isIdeationFailure = Boolean(ideation.status && ['FAILED', 'EXPIRED'].includes(ideation.status.status))
  const isCommonFailure = Boolean(commonStatus && !isCommonPolling && commonAnalysisId && commonStatus.status !== 'COMPLETED')
  const hasPageError = Boolean(error || completedAnalysis?.timestampValidationError || commonError || ideation.error || isIndividualFailure || isIdeationFailure || isCommonFailure)
  const individualStatusContent = status && !isPolling && analysisId && !(status.status === 'COMPLETED' && !isMobile) ? (
    <div className="space-y-3">
      {isIndividualFailure ? <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">분석을 완료하지 못했습니다{status.failure ? ` · ${referenceFailureMessage(status.failure.code)}` : ''}</p> : null}
      {status.status !== 'COMPLETED' ? <ReferenceAnalysisActions onOpenSubmissionModal={handleOpenSubmissionModal} triggerRef={submissionTriggerRef} showProjects={false} /> : null}
    </div>
  ) : null

  if (isMobile && (analysisId || referenceIdeationId || commonAnalysisId)) {
    const mobileStatus = analysisId ? status : referenceIdeationId ? ideation.status : commonStatus
    const mobileError = analysisId ? error : referenceIdeationId ? ideation.error : commonError
    const resultParams = new URLSearchParams()
    if (analysisId) resultParams.set('referenceAnalysisId', analysisId)
    else if (referenceIdeationId) resultParams.set('referenceIdeationId', referenceIdeationId)
    else if (commonAnalysisId) resultParams.set('commonAnalysisId', commonAnalysisId)
    const resultPath = `/reference?${resultParams.toString()}`

    return (
      <div className="w-full px-5 py-10">
        {mobileStatus || mobileError ? (
          <ReferenceMobileStatus
            key={resultPath}
            status={mobileStatus?.status ?? 'LOAD_FAILED'}
            failureCode={analysisId ? status?.failure?.code : undefined}
            resultPath={resultPath}
            analysisName={analysisId ? '레퍼런스 분석' : '기획 인사이트'}
          />
        ) : null}
      </div>
    )
  }

  return (
    <div className={isDesktopCompleted ? 'h-full min-h-0 w-full overflow-hidden px-16 py-6' : 'w-full space-y-8 px-16 py-10'}>
      {!analysisId && !commonAnalysisId && !referenceIdeationId && (
        <ReferenceSubmissionForm onSubmitted={handleSubmitted} />
      )}
      {isPolling && !error ? (
        <ReferenceAnalysisPendingPanel
          label="레퍼런스 분석을 진행하고 있어요."
          stageLabel={status ? REFERENCE_STATUS_STAGE_LABELS[status.status] ?? '분석 상태를 확인하고 있어요.' : '분석 상태를 확인하고 있어요.'}
          submissionModalOpen={isSubmissionModalOpen}
          onOpenSubmissionModal={handleOpenSubmissionModal}
          triggerRef={submissionTriggerRef}
        />
      ) : null}
      {isCommonPolling && !commonError ? (
        <ReferenceAnalysisPendingPanel
          label="기획 인사이트를 만들고 있어요."
          stageLabel={commonStatus ? COMMON_STATUS_STAGE_LABELS[commonStatus.status as keyof typeof COMMON_STATUS_STAGE_LABELS] ?? '기획 인사이트 상태를 확인하고 있어요.' : '기획 인사이트 상태를 확인하고 있어요.'}
          submissionModalOpen={isSubmissionModalOpen}
          onOpenSubmissionModal={handleOpenSubmissionModal}
          triggerRef={submissionTriggerRef}
        />
      ) : null}
      {ideation.status && ideation.isPolling && !ideation.error ? (
        <ReferenceAnalysisPendingPanel
          label="기획 인사이트를 만들고 있어요."
          stageLabel={COMMON_STATUS_STAGE_LABELS[ideation.status.status as keyof typeof COMMON_STATUS_STAGE_LABELS] ?? '기획 인사이트 상태를 확인하고 있어요.'}
          submissionModalOpen={isSubmissionModalOpen}
          onOpenSubmissionModal={handleOpenSubmissionModal}
          triggerRef={submissionTriggerRef}
        />
      ) : null}
      {!isIndividualFailure ? individualStatusContent : null}
      {hasPageError ? (
        <PageState>
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            {isIndividualFailure ? individualStatusContent : null}
            {Boolean(error) && <p role="alert" className="font-14-rg text-red-200">분석 상태를 확인하지 못했습니다.</p>}
            {completedAnalysis?.timestampValidationError ? <p role="alert" className="font-14-rg text-red-200">분석 결과의 타임스탬프를 검증하지 못했습니다.</p> : null}
            {Boolean(commonError) && <p role="alert" className="font-14-rg text-red-200">기획 인사이트 상태를 확인하지 못했습니다.</p>}
            {Boolean(ideation.error) && <p role="alert" className="font-14-rg text-red-200">기획 인사이트 상태를 확인하지 못했습니다.</p>}
            {isIdeationFailure && ideation.status ? <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">기획 인사이트를 완료하지 못했습니다{ideation.status.failure ? ` · ${ideation.status.failure.message}` : ''}</p> : null}
            {isCommonFailure && commonStatus ? <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 font-14-md text-red-100">기획 인사이트를 완료하지 못했습니다{commonStatus.failure ? ` · ${commonStatus.failure}` : ''}</p> : null}
            {isPolling && Boolean(error) ? <ReferenceAnalysisActions onOpenSubmissionModal={handleOpenSubmissionModal} triggerRef={submissionTriggerRef} /> : null}
          </div>
        </PageState>
      ) : null}
      {referenceIdeationId && ideation.status?.status === 'COMPLETED' && ideation.result && !isMobile ? <ReferenceIdeationView key={referenceIdeationId} ideation={ideation.status} /> : null}
      {referenceIdeationId && ideation.status?.status === 'COMPLETED' && ideation.result && !isMobile ? <ReferenceIdeationActionSidebar key={`ideation-actions:${referenceIdeationId}`} ideation={ideation.status} onResourceRefresh={ideation.refresh} onOpenSubmissionModal={handleOpenSubmissionModal} submissionTriggerRef={submissionTriggerRef} /> : null}
      {commonResult && commonAnalysisId && !isMobile ? <ReferenceCommonView result={commonResult} sourceIds={commonSourceIds} previewSources={previewSources} selectedReferences={selectedReferences} /> : null}
      {isDesktopCompleted && completedAnalysis && completedResult && completedReportInput && analysisId && status ? <div className="grid h-full min-h-0 grid-cols-[minmax(360px,420px)_minmax(0,1fr)] gap-8"><div className="min-h-0"><ReferenceEmbed platform={completedAnalysis.platform} platformVideoId={completedAnalysis.platformVideoId} fitViewport seekRequest={seekRequest} /></div><div data-testid="reference-analysis-results" className="min-h-0 overflow-y-auto pb-[8vh] pr-4 scrollbar-hide"><ReferenceIndividualView analysis={completedAnalysis} showEmbed={false} onSeek={handleSeek} /></div><ReferenceActionSidebar key={analysisId} referenceAnalysisId={analysisId} promptAvailable={status.promptAvailable} reportAvailable={status.reportAvailable} reportInput={completedReportInput} projection={createReferencePromptProjection(completedResult, completedAnalysis.durationSec)} onResourceRefresh={refresh} onOpenSubmissionModal={handleOpenSubmissionModal} submissionTriggerRef={submissionTriggerRef} /></div> : null}
      {!isMobile && !analysisId && !commonAnalysisId && !referenceIdeationId && !result && !commonResult && !isHistoryLoading && historyItems.length > 0 && (
        <ReferenceHistorySelector
          items={historyItems}
          plan={plan}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
        />
      )}
      <ReferenceSubmissionModal
        open={isSubmissionModalOpen}
        returnFocusRef={submissionTriggerRef}
        onClose={handleCloseSubmissionModal}
        onSubmitted={handleSubmitted}
      />
    </div>
  )
}
