'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileWarning } from 'lucide-react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { PageErrorState } from '@/components/errors/PageErrorState'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { mapShootingGuideToViewModel } from '@/features/shootingGuide/lib/mapShootingGuideToViewModel'
import { useGenerationPolling } from '@/features/shootingGuide/hooks/state/useGenerationPolling'
import { getGenerationStatusMessage, isGenerationCompleted } from '@/features/shootingGuide/lib/generationState'
import { SceneCard } from './SceneCard'
import type { Generation } from '@/lib/types/domain'
import { startGenerationFromCommand } from '@/lib/services/generations'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'
import { getStoredGenerationRequestId, storeGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import { createAppError, resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import {
  createOperationalErrorDiagnostic,
  createOperationalTraceId,
  toOpsEventProperties,
} from '@/lib/monitoring/operationalError'
import { FeedbackPrompt, type FeedbackPromptContent } from '@/components/feedback/FeedbackPrompt'
import {
  POLLING_MAX_DURATION_MS,
  POLLING_WARNING_THRESHOLD_MS,
} from '@/lib/utils/pollingThresholds'

function getShootingGuideErrorActions(
  error: ResolvedAppError,
  refresh: () => void
) {
  switch (error.kind) {
    case 'auth_expired':
      return [{ label: '다시 로그인', href: '/login' }]
    case 'forbidden':
      return [{ label: '처음으로', href: '/' }]
    case 'invalid_project_state':
      return [{ label: '새 프로젝트 시작', href: '/' }]
    case 'server_error':
    case 'network_error':
      return [
        { label: '새로고침', onClick: refresh },
        { label: '처음으로', href: '/', variant: 'secondary' as const },
      ]
    case 'missing_result':
    case 'unknown':
    default:
      return [
        { label: '새로고침', onClick: refresh },
        { label: '새 프로젝트 시작', href: '/', variant: 'secondary' as const },
      ]
  }
}

export function ShootingGuidePageClient({
  projectId,
  briefVersionId,
  generationRequestId,
  initialGeneration,
  initialError,
  feedbackPrompt,
}: {
  projectId: string | null
  briefVersionId: string | null
  generationRequestId: string | null
  initialGeneration: Generation | null
  initialError: ResolvedAppError | null
  feedbackPrompt: FeedbackPromptContent
}) {
  const router = useRouter()
  const [storedGenerationRequestId] = useState<string | null>(() => getStoredGenerationRequestId(projectId))
  const [startedGenerationRequestId, setStartedGenerationRequestId] = useState<string | null>(null)
  const [generationStartError, setGenerationStartError] = useState<{
    key: string
    error: ResolvedAppError
  } | null>(null)
  const [generationPollingTimeoutError, setGenerationPollingTimeoutError] = useState<{
    key: string
    error: ResolvedAppError
  } | null>(null)
  const startingGenerationKeyRef = useRef<string | null>(null)
  const isMountedRef = useRef(false)
  const generationStartKeyRef = useRef<string | null>(null)
  const trackedGenerationCompletionRef = useRef<Set<string>>(new Set())
  const trackedGenerationFailureRef = useRef<Set<string>>(new Set())
  const activeGenerationRequestId = generationRequestId ?? startedGenerationRequestId ?? storedGenerationRequestId
  const activeGenerationStartKey = projectId && briefVersionId
    ? `${projectId}:${briefVersionId}`
    : null

  useEffect(() => {
    isMountedRef.current = true

    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    storeGenerationRequestId(
      projectId,
      activeGenerationRequestId,
      initialGeneration?.briefVersionId ?? null
    )
  }, [
    activeGenerationRequestId,
    initialGeneration?.briefVersionId,
    projectId,
  ])

  useEffect(() => {
    if (generationRequestId) return
    if (!storedGenerationRequestId || !projectId) return

    router.replace(buildAnalyzeWorkflowStepPath('/shooting-guide', {
      projectId,
      generationRequestId: storedGenerationRequestId,
    }))
  }, [generationRequestId, storedGenerationRequestId, projectId, router])

  useEffect(() => {
    const generationStartKey = projectId && briefVersionId && !activeGenerationRequestId
      ? `${projectId}:${briefVersionId}`
      : null
    generationStartKeyRef.current = generationStartKey
    if (!projectId || !briefVersionId || !generationStartKey) return

    if (startingGenerationKeyRef.current === generationStartKey) return
    startingGenerationKeyRef.current = generationStartKey
    const traceId = createOperationalTraceId('generation-start')

    void startGenerationFromCommand(projectId, {
      briefVersionId,
      generationMode: 'single',
      variantCount: 1,
    })
      .then((generation) => {
        storeGenerationRequestId(
          projectId,
          generation.generationRequestId,
          generation.briefVersionId ?? briefVersionId
        )
        markWorkflowStepCompleted(projectId, 'generation')
        trackVercelEvent('generation_started', {
          projectId,
          source: 'shooting_guide_bootstrap',
          feature: 'generation',
          checkPoint: 'generation_start',
          flow: 'shooting_guide',
          step: 'shooting_guide_generation',
          traceId,
          mode: 'single',
        })

        if (!isMountedRef.current || generationStartKeyRef.current !== generationStartKey) return

        setStartedGenerationRequestId(generation.generationRequestId)
        router.replace(buildAnalyzeWorkflowStepPath('/shooting-guide', {
          projectId,
          generationRequestId: generation.generationRequestId,
        }))
      })
      .catch((error) => {
        if (!isMountedRef.current || generationStartKeyRef.current !== generationStartKey) return
        const recoveredGenerationRequestId = getStoredGenerationRequestId(projectId, briefVersionId)
        if (recoveredGenerationRequestId) {
          setStartedGenerationRequestId(recoveredGenerationRequestId)
          router.replace(buildAnalyzeWorkflowStepPath('/shooting-guide', {
            projectId,
            generationRequestId: recoveredGenerationRequestId,
          }))
          return
        }

        const appError = resolveAppError(error, 'generation_start')
        reportOperationalError(error, {
          eventName: 'generation_failed',
          appErrorContext: 'generation_start',
          projectId,
          feature: 'generation',
          checkPoint: 'generation_start',
          traceId,
          opsProperties: {
            source: 'shooting_guide_bootstrap',
            phase: 'start',
            error_kind: appError.kind,
            briefVersionId,
          },
        })
        setGenerationStartError({
          key: generationStartKey,
          error: appError,
        })
      })
      .finally(() => {
        if (startingGenerationKeyRef.current === generationStartKey) {
          startingGenerationKeyRef.current = null
        }
      })
  }, [
    activeGenerationRequestId,
    briefVersionId,
    projectId,
    router,
  ])

  const { generation, error, generationFailureMessage } = useGenerationPolling(
    projectId,
    activeGenerationRequestId,
    initialGeneration,
    initialError
  )
  const isGenerationPollingCompleted = isGenerationCompleted(generation)

  useEffect(() => {
    if (!projectId || !generation) return

    storeGenerationRequestId(
      projectId,
      generation.generationRequestId,
      generation.briefVersionId
    )
  }, [generation, projectId])

  useEffect(() => {
    if (!initialError || !projectId) return

    const failureKey = `${projectId}:generation_bootstrap:${initialError.kind}:${initialError.message}`
    if (trackedGenerationFailureRef.current.has(failureKey)) return

    const diagnostic = createOperationalErrorDiagnostic(initialError)

    trackedGenerationFailureRef.current.add(failureKey)
    trackVercelEvent('generation_failed', {
      projectId,
      source: 'shooting_guide_bootstrap',
      feature: 'generation',
      checkPoint: 'generation_bootstrap',
      flow: 'shooting_guide',
      step: 'shooting_guide_generation',
      traceId: createOperationalTraceId('generation-bootstrap'),
      generationRequestId: activeGenerationRequestId,
      ...toOpsEventProperties(diagnostic),
    })
  }, [activeGenerationRequestId, initialError, projectId])

  useEffect(() => {
    if (!activeGenerationRequestId || !projectId) return
    if (generationPollingTimeoutError?.key === activeGenerationRequestId) return
    if (generationFailureMessage || error || isGenerationPollingCompleted) return

    const traceId = createOperationalTraceId('generation-polling')

    const warningTimer = window.setTimeout(() => {
      trackVercelEvent('generation_polling_slow', {
        projectId,
        source: 'generation_polling',
        feature: 'generation',
        checkPoint: 'generation_polling',
        flow: 'shooting_guide',
        step: 'shooting_guide_generation',
        traceId,
        opsStatus: 'blocked',
        errorCategory: 'timeout_error',
        errorMessage: 'shooting-guide에서 polling 2분 초과',
        generationRequestId: activeGenerationRequestId,
        pollingElapsedMs: POLLING_WARNING_THRESHOLD_MS,
      })
    }, POLLING_WARNING_THRESHOLD_MS)

    const timeoutTimer = window.setTimeout(() => {
      const timeoutMessage = 'shooting-guide에서 polling 5분 초과'
      const failureKey = `${activeGenerationRequestId}:polling_timeout`
      if (!trackedGenerationFailureRef.current.has(failureKey)) {
        trackedGenerationFailureRef.current.add(failureKey)
        trackVercelEvent('generation_failed', {
          projectId,
          source: 'generation_polling',
          phase: 'polling_timeout',
          feature: 'generation',
          checkPoint: 'generation_polling',
          flow: 'shooting_guide',
          step: 'shooting_guide_generation',
          traceId,
          errorCategory: 'timeout_error',
          errorMessage: timeoutMessage,
          generationRequestId: activeGenerationRequestId,
          pollingElapsedMs: POLLING_MAX_DURATION_MS,
        })
      }
      setGenerationPollingTimeoutError({
        key: activeGenerationRequestId,
        error: {
          kind: 'server_error',
          context: 'generation_polling',
          status: null,
          title: '촬영가이드 생성 시간이 초과되었습니다',
          message: timeoutMessage,
        },
      })
    }, POLLING_MAX_DURATION_MS)

    return () => {
      window.clearTimeout(warningTimer)
      window.clearTimeout(timeoutTimer)
    }
  }, [
    activeGenerationRequestId,
    error,
    generationFailureMessage,
    generationPollingTimeoutError,
    isGenerationPollingCompleted,
    projectId,
  ])

  useEffect(() => {
    if (!generation || !activeGenerationRequestId || !isGenerationCompleted(generation)) return
    if (trackedGenerationCompletionRef.current.has(activeGenerationRequestId)) return

    trackedGenerationCompletionRef.current.add(activeGenerationRequestId)
    trackVercelEvent('generation_completed', {
      projectId,
      source: 'generation_polling',
      feature: 'generation',
      checkPoint: 'generation_polling',
      flow: 'shooting_guide',
      step: 'shooting_guide_generation',
      traceId: createOperationalTraceId('generation-completed'),
      generationRequestId: activeGenerationRequestId,
      mode: generation.generationMode ?? undefined,
    })
  }, [activeGenerationRequestId, generation, projectId])

  useEffect(() => {
    if (!activeGenerationRequestId) return

    const failureReason = generationFailureMessage ?? error?.message ?? null
    if (!failureReason) return

    const failureKey = `${activeGenerationRequestId}:${failureReason}`
    if (trackedGenerationFailureRef.current.has(failureKey)) return

    trackedGenerationFailureRef.current.add(failureKey)
    const appError = error ?? createAppError('server_error', 'generation_polling')
    const diagnostic = createOperationalErrorDiagnostic(
      appError,
      null,
      generationFailureMessage?.toLowerCase().includes('timeout') ?? false
    )

    trackVercelEvent('generation_failed', {
      projectId,
      source: generationFailureMessage ? 'generation_polling' : 'generation_fetch',
      phase: generationFailureMessage ? 'polling_result' : 'fetch',
      feature: 'generation',
      checkPoint: 'generation_polling',
      flow: 'shooting_guide',
      step: 'shooting_guide_generation',
      traceId: createOperationalTraceId('generation-polling-failure'),
      generationRequestId: activeGenerationRequestId,
      failureReason,
      ...toOpsEventProperties(diagnostic),
      error_kind: error?.kind,
    })
  }, [activeGenerationRequestId, error, generationFailureMessage, projectId])

  const shootingGuide = useMemo(() => (
    generation && isGenerationCompleted(generation)
      ? generation.shootingGuide
      : null
  ), [generation])
  const viewModel = useMemo(() => (
    shootingGuide ? mapShootingGuideToViewModel(shootingGuide) : null
  ), [shootingGuide])
  const activeGenerationStartError = generationStartError?.key === activeGenerationStartKey
    ? generationStartError.error
    : null
  const activeGenerationPollingTimeoutError =
    generationPollingTimeoutError?.key === activeGenerationRequestId
      ? generationPollingTimeoutError.error
      : null
  const pageError = !projectId || (!activeGenerationRequestId && !briefVersionId && !storedGenerationRequestId)
    ? createAppError('invalid_project_state', 'generation_bootstrap')
    : activeGenerationStartError ?? activeGenerationPollingTimeoutError ?? error

  if (pageError) {
    return (
      <PageErrorState
        title={pageError.title}
        description={pageError.message}
        icon={FileWarning}
        className="min-h-[520px]"
        actions={getShootingGuideErrorActions(pageError, () => router.refresh())}
      />
    )
  }

  return (
    <div className="relative min-h-[640px]">
      {generationFailureMessage ? (
        <div className="rounded-xl border border-red-300/30 bg-red-500/10 p-6 text-red-100">
          <p className="font-medium">촬영가이드 생성 중 문제가 발생했습니다.</p>
          <p className="mt-2 text-sm text-red-100/80">{generationFailureMessage}</p>
        </div>
      ) : null}

      {viewModel ? (
        <>
          {projectId ? (
            <FeedbackPrompt
              projectId={projectId}
              content={feedbackPrompt}
              className="mb-6"
            />
          ) : null}
          {viewModel.scenes.map((scene) => (
            <SceneCard key={scene.sceneLabel} scene={scene} />
          ))}
        </>
      ) : null}

      <AnalysisLoadingOverlay
        visible={!shootingGuide || !viewModel}
        label={getGenerationStatusMessage(generation)}
      />
    </div>
  )
}
