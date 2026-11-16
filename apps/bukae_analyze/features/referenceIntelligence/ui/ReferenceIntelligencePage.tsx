'use client'

import Link from 'next/link'
import { AlertTriangle, Clock3, Link2Off, Plus, Search, WifiOff } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { isRetryableReadError, resolveAppError } from '@/lib/errors/appError'
import { ProFeatureDialog } from '@/features/plan/ui/ProFeatureDialog'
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
import { referenceFailurePresentation } from '@/lib/errors/referenceFailure'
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
  const [isReadRetrying, setIsReadRetrying] = useState(false)
  const readRetryPendingRef = useRef(false)
  const [isSubmissionModalOpen, setIsSubmissionModalOpen] = useState(false)
  const [seekRequest, setSeekRequest] = useState<ReferenceSeekRequest | null>(null)
  const submissionTriggerRef = useRef<HTMLButtonElement>(null)
  const recoveryTriggerRef = useRef<HTMLElement>(null)
  const seekRequestIdRef = useRef(0)
  const analysisId = requestedId
  const analysis = useReferenceIntelligence(analysisId)
  const { status, result, error, refresh } = analysis
  const { status: commonStatus, result: commonResult, sourceIds: commonSourceIds, previewSources, selectedReferences, error: commonError, refresh: refreshCommon } = useCommonReferenceIntelligence(commonAnalysisId)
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
  const currentReadError = analysisId ? error : referenceIdeationId ? ideation.error : commonError
  const hasCompletedData = Boolean((analysisId && completedResult && !completedAnalysis?.timestampValidationError) || (referenceIdeationId && ideation.status?.status === 'COMPLETED' && ideation.result) || (commonAnalysisId && commonResult))
  const refreshCurrent = analysisId ? refresh : referenceIdeationId ? ideation.refresh : refreshCommon
  const currentAction = referenceIdeationId ? ideation : analysis
  const actionError = currentAction.actionError ? resolveAppError(currentAction.actionError) : null
  const [dismissedPlanError, setDismissedPlanError] = useState<unknown>(null)
  const closePlanError = useCallback(() => setDismissedPlanError(currentAction.actionError), [currentAction.actionError])
  // A late recovery rejection must not cover or inert an active input dialog.
  const planErrorOpen = Boolean(!isSubmissionModalOpen && currentAction.actionError && currentAction.actionError !== dismissedPlanError && actionError && ['beta_trial_exhausted', 'pro_subscription_required'].includes(actionError.kind))
  const missingCompletedResult = Boolean((status?.status === 'COMPLETED' && !status.result) || (ideation.status?.status === 'COMPLETED' && !ideation.result) || (commonStatus?.status === 'COMPLETED' && !commonResult))
  const hasPageError = Boolean(missingCompletedResult || (currentReadError && !hasCompletedData) || completedAnalysis?.timestampValidationError || isIndividualFailure || isIdeationFailure || isCommonFailure)
  const failureCode = analysisId ? status?.failure?.code : referenceIdeationId ? ideation.status?.failure?.code : undefined
  const expired = (analysisId ? status?.status : referenceIdeationId ? ideation.status?.status : commonStatus?.status) === 'EXPIRED'
  const readPresentation = currentReadError ? resolveAppError(currentReadError) : null
  const failurePresentation = referenceFailurePresentation(expired ? 'EXPIRED' : failureCode ?? 'INTERNAL', referenceIdeationId ? 'ideation' : 'analysis')
  const errorPresentation = missingCompletedResult || completedAnalysis?.timestampValidationError
    ? { title: '결과를 표시하지 못했어요', description: '분석 결과가 필요한 형식을 갖추지 못했어요. 목록에서 작업 상태를 확인해 주세요.' }
    : currentReadError && !hasCompletedData
      ? { title: isRetryableReadError(currentReadError) ? '결과를 가져오지 못했어요' : readPresentation!.title, description: isRetryableReadError(currentReadError) ? '연결 상태를 확인한 뒤 다시 시도해 주세요.' : readPresentation!.message }
      : failurePresentation
  const reanalyze = async () => {
    recoveryTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const id = await currentAction.reanalyze()
    if (id) router.push(`/reference?${referenceIdeationId ? 'referenceIdeationId' : 'referenceAnalysisId'}=${encodeURIComponent(id)}`)
  }
  const retryCurrentRead = async () => {
    if (readRetryPendingRef.current) return
    readRetryPendingRef.current = true
    setIsReadRetrying(true)
    try { await refreshCurrent() } finally { readRetryPendingRef.current = false; setIsReadRetrying(false) }
  }
  const retryRead = Boolean(currentReadError && !hasCompletedData && isRetryableReadError(currentReadError))
  const canRegenerate = !currentReadError && !commonAnalysisId && currentAction.canReanalyze
  const errorActions = [
    ...(retryRead ? [{ label: isReadRetrying ? '확인 중…' : '다시 시도', onClick: () => { void retryCurrentRead() }, pending: isReadRetrying }] : []),
    ...(canRegenerate ? [{ label: currentAction.isReanalyzing ? (referenceIdeationId ? '기획 요청 중…' : '분석 요청 중…') : (referenceIdeationId ? '다시 기획하기' : '다시 분석하기'), onClick: () => { void reanalyze() }, pending: currentAction.isReanalyzing }] : []),
    { label: '목록으로', href: '/projects', variant: retryRead || canRegenerate ? 'secondary' as const : 'primary' as const },
  ]
  const errorIcon = expired ? Clock3 : retryRead ? WifiOff : failureCode?.startsWith('SOURCE_') ? Link2Off : readPresentation?.kind === 'result_not_found' ? Search : AlertTriangle
  const errorContent = <PageErrorState {...errorPresentation} icon={errorIcon} actions={errorActions} />
  const newAnalysisAction = (
    <div className="fixed right-0 top-1/2 z-[60] -translate-y-1/2 rounded-l-xl border border-r-0 border-white/15 bg-white/[0.03] p-2">
      <button ref={submissionTriggerRef} type="button" aria-label="레퍼런스 분석" title="새 레퍼런스 분석" onClick={handleOpenSubmissionModal} className="flex size-11 items-center justify-center rounded-lg text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight"><Plus size={20} aria-hidden /></button>
    </div>
  )
  const actionFeedback = actionError && !['beta_trial_exhausted', 'pro_subscription_required'].includes(actionError.kind)
    ? <p role="alert" className="text-center font-14-rg text-white/70">{actionError.title} · {actionError.message}</p> : null
  const dialogs = <>
    <ReferenceSubmissionModal open={isSubmissionModalOpen} returnFocusRef={submissionTriggerRef} onClose={handleCloseSubmissionModal} onSubmitted={handleSubmitted} />
    <ProFeatureDialog open={planErrorOpen} title={actionError?.title ?? 'Pro 구독이 필요한 기능이에요'} onClose={closePlanError} returnFocusRef={recoveryTriggerRef} />
  </>

  const refreshErrorBanner = currentReadError && hasCompletedData ? (
        <div role="alert" className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-white/15 bg-white/5 p-4 font-14-rg text-white/75">
          <span>최신 상태를 확인하지 못했어요. 기존 결과를 표시하고 있어요.</span>
          {isRetryableReadError(currentReadError) ? <button type="button" className="shrink-0 text-highlight" disabled={isReadRetrying} aria-busy={isReadRetrying || undefined} onClick={() => { void retryCurrentRead() }}>{isReadRetrying ? '확인 중…' : '다시 시도'}</button> : null}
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
        {refreshErrorBanner}
        {hasPageError ? <>{errorContent}{actionFeedback}{newAnalysisAction}</> : mobileStatus || mobileError ? (
          <ReferenceMobileStatus
            key={resultPath}
            status={mobileStatus?.status ?? 'LOAD_FAILED'}
            failureCode={analysisId ? status?.failure?.code : undefined}
            resultPath={resultPath}
            analysisName={analysisId ? '레퍼런스 분석' : '기획 인사이트'}
          />
        ) : null}
        {dialogs}
      </div>
    )
  }

  return (
    <div className={isDesktopCompleted ? 'flex h-full min-h-0 w-full flex-col overflow-hidden px-16 py-6' : 'w-full space-y-8 px-16 py-10'}>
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
      {refreshErrorBanner}
      {hasPageError ? <><PageState>{errorContent}{actionFeedback}</PageState>{newAnalysisAction}</> : null}
      {referenceIdeationId && ideation.status?.status === 'COMPLETED' && ideation.result && !isMobile ? <ReferenceIdeationView key={referenceIdeationId} ideation={ideation.status} /> : null}
      {referenceIdeationId && ideation.status?.status === 'COMPLETED' && ideation.result && !isMobile ? <ReferenceIdeationActionSidebar key={`ideation-actions:${referenceIdeationId}`} ideation={ideation.status} onResourceRefresh={ideation.refresh} onOpenSubmissionModal={handleOpenSubmissionModal} submissionTriggerRef={submissionTriggerRef} /> : null}
      {commonResult && commonAnalysisId && !isMobile ? <ReferenceCommonView result={commonResult} sourceIds={commonSourceIds} previewSources={previewSources} selectedReferences={selectedReferences} /> : null}
      {isDesktopCompleted && completedAnalysis && completedResult && completedReportInput && analysisId && status ? <div className="grid min-h-0 flex-1 grid-cols-[minmax(280px,340px)_minmax(0,1fr)] gap-8 xl:gap-10"><div className="min-h-0"><ReferenceEmbed platform={completedAnalysis.platform} platformVideoId={completedAnalysis.platformVideoId} fitViewport seekRequest={seekRequest} /></div><div data-testid="reference-analysis-results" className="flex min-h-0 flex-col overflow-hidden"><ReferenceIndividualView key={analysisId} analysis={completedAnalysis} showEmbed={false} onSeek={handleSeek} /></div><ReferenceActionSidebar key={analysisId} referenceAnalysisId={analysisId} promptAvailable={status.promptAvailable} reportAvailable={status.reportAvailable} reportInput={completedReportInput} projection={createReferencePromptProjection(completedResult, completedAnalysis.durationSec)} onResourceRefresh={refresh} onOpenSubmissionModal={handleOpenSubmissionModal} submissionTriggerRef={submissionTriggerRef} /></div> : null}
      {!isMobile && !analysisId && !commonAnalysisId && !referenceIdeationId && !result && !commonResult && !isHistoryLoading && historyItems.length > 0 && (
        <ReferenceHistorySelector
          items={historyItems}
          plan={plan}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
        />
      )}
      {dialogs}
    </div>
  )
}
