'use client'

import { useEffect, useRef, useState } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { createAppError, type ResolvedAppError } from '@/lib/errors/appError'
import {
  createOperationalErrorDiagnostic,
  createOperationalTraceId,
  toOpsEventProperties,
} from '@/lib/monitoring/operationalError'
import { storeGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import type { Generation } from '@/lib/types/domain'
import {
  POLLING_MAX_DURATION_MS,
  POLLING_WARNING_THRESHOLD_MS,
} from '@/lib/utils/pollingThresholds'
import { isGenerationCompleted } from '../../lib/generationState'

export function useGenerationOperationalTracking(params: {
  projectId: string | null
  activeGenerationRequestId: string | null
  isHistoryReviewMode: boolean
  generation: Generation | null
  generationFailureMessage: string | null
  error: ResolvedAppError | null
  initialError: ResolvedAppError | null
}): ResolvedAppError | null {
  const {
    projectId,
    activeGenerationRequestId,
    isHistoryReviewMode,
    generation,
    generationFailureMessage,
    error,
    initialError,
  } = params
  const [generationPollingTimeoutError, setGenerationPollingTimeoutError] = useState<{
    key: string
    error: ResolvedAppError
  } | null>(null)
  const trackedGenerationCompletionRef = useRef<Set<string>>(new Set())
  const trackedGenerationFailureRef = useRef<Set<string>>(new Set())
  const isGenerationPollingCompleted = isGenerationCompleted(generation)
  const activeGenerationPollingTimeoutError =
    generationPollingTimeoutError?.key === activeGenerationRequestId
      ? generationPollingTimeoutError.error
      : null

  useEffect(() => {
    if (!projectId || !generation) return

    storeGenerationRequestId(
      projectId,
      generation.generationRequestId,
      generation.briefVersionId
    )
  }, [generation, projectId])

  useEffect(() => {
    if (!initialError || !projectId || isHistoryReviewMode) return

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
  }, [activeGenerationRequestId, initialError, isHistoryReviewMode, projectId])

  useEffect(() => {
    if (isHistoryReviewMode || !activeGenerationRequestId || !projectId) return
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
      const timeoutMessage = 'shooting-guide에서 polling 8분 초과'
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
    isHistoryReviewMode,
    isGenerationPollingCompleted,
    projectId,
  ])

  useEffect(() => {
    if (isHistoryReviewMode || !generation || !activeGenerationRequestId || !isGenerationCompleted(generation)) return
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
  }, [activeGenerationRequestId, generation, isHistoryReviewMode, projectId])

  useEffect(() => {
    if (isHistoryReviewMode || !activeGenerationRequestId) return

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
  }, [activeGenerationRequestId, error, generationFailureMessage, isHistoryReviewMode, projectId])

  return activeGenerationPollingTimeoutError
}
