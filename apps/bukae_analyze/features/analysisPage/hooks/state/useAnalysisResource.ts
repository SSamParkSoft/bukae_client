'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import {
  createOperationalErrorDiagnostic,
  createOperationalTraceId,
  toOpsEventProperties,
} from '@/lib/monitoring/operationalError'
import { getBenchmarkAnalysis } from '@/lib/services/benchmarkAnalysis'
import { getProjectPollingState } from '@/lib/services/projects'
import {
  POLLING_MAX_DURATION_MS,
  POLLING_WARNING_THRESHOLD_MS,
} from '@/lib/utils/pollingThresholds'
import {
  createAnalysisResourceSnapshot,
  deriveAnalysisResourceState,
  EMPTY_ANALYSIS_RESOURCE_SNAPSHOT,
  isAnalysisReadySnapshot,
  isAnalysisTerminalFailure,
  type AnalysisResourceSnapshotState,
  type AnalysisResourceState,
} from '@/lib/utils/analysisResource'

const POLL_INTERVAL_MS = 2500
const COMPLETED_RESULT_RETRY_MS = 1000
const MAX_COMPLETED_RESULT_RETRIES = 10

interface LocalAnalysisResourceSnapshot {
  projectId: string
  initialSnapshot: AnalysisResourceSnapshotState
  snapshot: AnalysisResourceSnapshotState
}

function createLocalAnalysisResourceSnapshot(
  projectId: string,
  initialSnapshot: AnalysisResourceSnapshotState,
  snapshot: AnalysisResourceSnapshotState = initialSnapshot
): LocalAnalysisResourceSnapshot {
  return {
    projectId,
    initialSnapshot,
    snapshot,
  }
}

function isCurrentAnalysisResourceSnapshot(
  state: LocalAnalysisResourceSnapshot,
  projectId: string,
  initialSnapshot: AnalysisResourceSnapshotState
): boolean {
  return (
    state.projectId === projectId &&
    state.initialSnapshot === initialSnapshot
  )
}

export function useAnalysisResource(
  projectId: string,
  initialSnapshot?: AnalysisResourceSnapshotState | null,
  initialError?: ResolvedAppError | null
): AnalysisResourceState {
  const initialSnapshotState = useMemo(() => (
    initialSnapshot ?? {
      ...EMPTY_ANALYSIS_RESOURCE_SNAPSHOT,
      errorMessage: initialError?.message ?? null,
      appError: initialError ?? null,
    }
  ), [initialError, initialSnapshot])
  const [localSnapshot, setLocalSnapshot] = useState<LocalAnalysisResourceSnapshot>(() => (
    createLocalAnalysisResourceSnapshot(projectId, initialSnapshotState)
  ))
  const snapshot = isCurrentAnalysisResourceSnapshot(
    localSnapshot,
    projectId,
    initialSnapshotState
  )
    ? localSnapshot.snapshot
    : initialSnapshotState
  const latestResultRef = useRef(snapshot.result)
  const trackedAnalysisCompletionRef = useRef<Set<string>>(new Set())
  const trackedAnalysisFailureRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    latestResultRef.current = snapshot.result
  }, [snapshot.result])

  useEffect(() => {
    if (!initialError) return

    const failureKey = `${projectId}:analysis_bootstrap:${initialError.kind}:${initialError.message}`
    if (trackedAnalysisFailureRef.current.has(failureKey)) return

    const diagnostic = createOperationalErrorDiagnostic(initialError)

    trackedAnalysisFailureRef.current.add(failureKey)
    trackVercelEvent('analysis_failed', {
      projectId,
      source: 'analysis_bootstrap',
      feature: 'analysis',
      checkPoint: 'analysis_bootstrap',
      flow: 'analysis',
      step: 'analysis_bootstrap',
      traceId: createOperationalTraceId('analysis-bootstrap'),
      ...toOpsEventProperties(diagnostic),
    })
  }, [initialError, projectId])

  useEffect(() => {
    if (initialSnapshot && (
      isAnalysisReadySnapshot(initialSnapshot) ||
      isAnalysisTerminalFailure(initialSnapshot)
    )) {
      return
    }

    let cancelled = false
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    let completedRetryCount = 0
    const pollingStartedAt = Date.now()
    let hasTrackedPollingWarning = false
    const traceId = createOperationalTraceId('analysis-polling')

    async function syncAnalysisResult() {
      try {
        const elapsedMs = Date.now() - pollingStartedAt

        if (elapsedMs >= POLLING_WARNING_THRESHOLD_MS && !hasTrackedPollingWarning) {
          hasTrackedPollingWarning = true
          trackVercelEvent('analysis_polling_slow', {
            projectId,
            source: 'analysis_polling',
            feature: 'analysis',
            checkPoint: 'analysis_polling',
            flow: 'analysis',
            step: 'analysis_polling',
            traceId,
            opsStatus: 'blocked',
            errorCategory: 'timeout_error',
            errorMessage: 'analysis에서 polling 2분 초과',
            pollingElapsedMs: elapsedMs,
          })
        }

        if (elapsedMs >= POLLING_MAX_DURATION_MS) {
          const timeoutMessage = 'analysis에서 polling 5분 초과'
          const failureKey = `${projectId}:polling_timeout`
          if (!trackedAnalysisFailureRef.current.has(failureKey)) {
            trackedAnalysisFailureRef.current.add(failureKey)
            trackVercelEvent('analysis_failed', {
              projectId,
              source: 'analysis_polling',
              phase: 'polling_timeout',
              feature: 'analysis',
              checkPoint: 'analysis_polling',
              flow: 'analysis',
              step: 'analysis_polling',
              traceId,
              errorCategory: 'timeout_error',
              errorMessage: timeoutMessage,
              pollingElapsedMs: elapsedMs,
            })
          }
          setLocalSnapshot((prev) => {
            const current = isCurrentAnalysisResourceSnapshot(
              prev,
              projectId,
              initialSnapshotState
            )
              ? prev.snapshot
              : initialSnapshotState

            return createLocalAnalysisResourceSnapshot(
              projectId,
              initialSnapshotState,
              {
                ...current,
                errorMessage: timeoutMessage,
                appError: null,
              }
            )
          })
          return
        }

        const [project, analysisSnapshot] = await Promise.all([
          getProjectPollingState(projectId),
          getBenchmarkAnalysis(projectId),
        ])
        if (cancelled) return
        const nextSnapshot = createAnalysisResourceSnapshot({
          project,
          snapshot: analysisSnapshot,
          previousResult: latestResultRef.current,
        })

        setLocalSnapshot(createLocalAnalysisResourceSnapshot(
          projectId,
          initialSnapshotState,
          nextSnapshot
        ))

        const reachedCompletion = nextSnapshot.isCompleted
        const hasResult = nextSnapshot.result !== null

        if (nextSnapshot.errorMessage) {
          const failureKey = `${projectId}:${nextSnapshot.errorMessage}`
          if (!trackedAnalysisFailureRef.current.has(failureKey)) {
            trackedAnalysisFailureRef.current.add(failureKey)
            trackVercelEvent('analysis_failed', {
              projectId,
              source: 'analysis_polling',
              feature: 'analysis',
              checkPoint: 'analysis_polling',
              flow: 'analysis',
              step: 'analysis_polling',
              traceId,
              errorCategory: 'project_state_error',
              errorMessage: nextSnapshot.errorMessage,
            })
          }
          return
        }

        if (reachedCompletion && hasResult) {
          if (!trackedAnalysisCompletionRef.current.has(projectId)) {
            trackedAnalysisCompletionRef.current.add(projectId)
            trackVercelEvent('analysis_completed', {
              projectId,
              source: 'analysis_polling',
              feature: 'analysis',
              checkPoint: 'analysis_polling',
              flow: 'analysis',
              step: 'analysis_polling',
              traceId,
            })
          }
          return
        }

        if (reachedCompletion) {
          completedRetryCount += 1

          if (completedRetryCount >= MAX_COMPLETED_RESULT_RETRIES) {
            const failureKey = `${projectId}:completed_missing_result`
            if (!trackedAnalysisFailureRef.current.has(failureKey)) {
              trackedAnalysisFailureRef.current.add(failureKey)
              trackVercelEvent('analysis_failed', {
                projectId,
                source: 'analysis_polling',
                phase: 'completed_missing_result',
                feature: 'analysis',
                checkPoint: 'analysis_polling',
                flow: 'analysis',
                step: 'analysis_polling',
                traceId,
                errorCategory: 'missing_result',
                completedRetryCount,
              })
            }
            setLocalSnapshot((prev) => {
              const current = isCurrentAnalysisResourceSnapshot(
                prev,
                projectId,
                initialSnapshotState
              )
                ? prev.snapshot
                : initialSnapshotState

              return createLocalAnalysisResourceSnapshot(
                projectId,
                initialSnapshotState,
                {
                  ...current,
                  errorMessage: '분석은 완료되었지만 결과 데이터를 불러오지 못했습니다.',
                  appError: null,
                }
              )
            })
            return
          }
        } else {
          completedRetryCount = 0
        }

        const nextDelay =
          reachedCompletion
            ? COMPLETED_RESULT_RETRY_MS
            : POLL_INTERVAL_MS

        timeoutId = setTimeout(syncAnalysisResult, nextDelay)
      } catch (error) {
        if (cancelled) return
        const appError = resolveAppError(error, 'analysis_polling')
        const failureKey = `${projectId}:${appError.kind}:${appError.message}`
        if (!trackedAnalysisFailureRef.current.has(failureKey)) {
          trackedAnalysisFailureRef.current.add(failureKey)
          reportOperationalError(error, {
            eventName: 'analysis_failed',
            appErrorContext: 'analysis_polling',
            projectId,
            feature: 'analysis',
            checkPoint: 'analysis_polling',
            traceId,
            opsProperties: {
              source: 'analysis_polling',
              error_kind: appError.kind,
            },
          })
        }
        setLocalSnapshot((prev) => {
          const current = isCurrentAnalysisResourceSnapshot(
            prev,
            projectId,
            initialSnapshotState
          )
            ? prev.snapshot
            : initialSnapshotState

          return createLocalAnalysisResourceSnapshot(
            projectId,
            initialSnapshotState,
            {
              ...current,
              errorMessage: appError.message,
              appError,
            }
          )
        })
        timeoutId = setTimeout(syncAnalysisResult, POLL_INTERVAL_MS)
      }
    }

    syncAnalysisResult()

    return () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [initialSnapshot, initialSnapshotState, projectId])

  return deriveAnalysisResourceState(snapshot)
}
