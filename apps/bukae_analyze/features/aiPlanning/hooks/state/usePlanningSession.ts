'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { getPlanningSession } from '@/lib/services/planning'
import {
  formatWorkflowState,
  getProjectWorkflowState,
  isPlanningStep,
} from '@/lib/services/projectWorkflowState'
import { createProjectWorkflow, isProjectFailedWorkflow } from '@/lib/types/domain'
import type { PlanningSession } from '@/lib/types/domain'
import {
  POLLING_MAX_DURATION_MS,
  POLLING_WARNING_THRESHOLD_MS,
} from '@/lib/utils/pollingThresholds'

const POLLING_INTERVAL_MS = 5000

export interface PlanningSessionState {
  session: PlanningSession | null
  isLoading: boolean
  errorMessage: string | null
  appError: ResolvedAppError | null
  replaceSession: (nextSession: PlanningSession) => void
}

interface LocalPlanningSessionState {
  projectId: string
  enabled: boolean
  initialSession: PlanningSession | null
  session: PlanningSession | null
  isLoading: boolean
  errorMessage: string | null
  appError: ResolvedAppError | null
}

function createLocalPlanningSessionState(
  projectId: string,
  initialSession: PlanningSession | null,
  enabled: boolean
): LocalPlanningSessionState {
  return {
    projectId,
    enabled,
    initialSession,
    session: initialSession,
    isLoading: enabled && shouldKeepPolling(initialSession),
    errorMessage: getFailureMessage(initialSession) ?? getProjectStatusFailureMessage(initialSession),
    appError: null,
  }
}

function isCurrentPlanningSessionState(
  state: LocalPlanningSessionState,
  projectId: string,
  initialSession: PlanningSession | null,
  enabled: boolean
): boolean {
  return (
    state.projectId === projectId &&
    state.initialSession === initialSession &&
    state.enabled === enabled
  )
}

function getFailureMessage(session: PlanningSession | null): string | null {
  if (!session?.failure) return null

  return (
    session.failure.summary ??
    session.failure.message ??
    '기획 질문을 불러오는 중 문제가 발생했습니다.'
  )
}

function getProjectStatusFailureMessage(session: PlanningSession | null): string | null {
  if (!session) return null
  if (!isProjectFailedWorkflow(getPlanningProjectWorkflow(session))) return null

  return '기획 질문 생성에 실패했습니다. 새로운 프로젝트로 다시 시작해주세요.'
}

function getPlanningProjectWorkflow(session: PlanningSession) {
  return session.projectWorkflow ?? createProjectWorkflow({
    status: session.projectStatus,
    currentStep: session.currentStep,
  })
}

function shouldKeepPolling(session: PlanningSession | null): boolean {
  if (!session) return true
  if (getFailureMessage(session)) return false
  if (getProjectStatusFailureMessage(session)) return false
  if (session.readyForApproval) return false
  if (session.clarifyingQuestions.length === 0) return true
  if (session.planningStatus === 'WAITING_FOR_USER') return false
  const isPt1 = session.planningMode?.toLowerCase().includes('pt1') ?? false
  if (isPt1) return true
  return false
}

export function usePlanningSession(
  projectId: string,
  initialSession: PlanningSession | null = null,
  enabled = true
): PlanningSessionState {
  const [localState, setLocalState] = useState<LocalPlanningSessionState>(() => (
    createLocalPlanningSessionState(projectId, initialSession, enabled)
  ))
  const currentState = isCurrentPlanningSessionState(localState, projectId, initialSession, enabled)
    ? localState
    : createLocalPlanningSessionState(projectId, initialSession, enabled)
  const attemptsRef = useRef(0)
  const trackedPlanningSessionFailureRef = useRef<Set<string>>(new Set())
  const updateCurrentState = useCallback((
    updater: (state: LocalPlanningSessionState) => LocalPlanningSessionState
  ) => {
    setLocalState((prev) => updater(
      isCurrentPlanningSessionState(prev, projectId, initialSession, enabled)
        ? prev
        : createLocalPlanningSessionState(projectId, initialSession, enabled)
    ))
  }, [enabled, initialSession, projectId])
  const replaceSession = useCallback((nextSession: PlanningSession) => {
    updateCurrentState((prev) => ({ ...prev, session: nextSession }))
  }, [updateCurrentState])

  useEffect(() => {
    let cancelled = false
    let timeoutId: number | null = null
    const traceId = createOperationalTraceId('pt1-question-generation')
    const startedAt = Date.now()
    let hasWarnedSlowPolling = false

    attemptsRef.current = 0

    if (!enabled || !shouldKeepPolling(initialSession)) {
      return
    }

    async function poll(): Promise<void> {
      try {
        const nextSession = await getPlanningSession(projectId)

        if (cancelled) return

        updateCurrentState((prev) => ({ ...prev, session: nextSession }))

        const failureMessage = getFailureMessage(nextSession) ?? getProjectStatusFailureMessage(nextSession)
        if (failureMessage) {
          const failureKey = `${projectId}:pt1_question_generation:${failureMessage}`
          if (!trackedPlanningSessionFailureRef.current.has(failureKey)) {
            trackedPlanningSessionFailureRef.current.add(failureKey)
            trackVercelEvent('ai_planning_question_failed', {
              projectId,
              source: 'planning_session_polling',
              feature: 'ai_planning',
              checkPoint: 'pt1_question_generation',
              flow: 'ai_planning',
              step: 'pt1_question_generation',
              traceId,
              errorCategory: 'project_state_error',
              errorMessage: failureMessage,
              planningStatus: nextSession.planningStatus,
              projectStatus: nextSession.projectStatus,
              currentStep: nextSession.currentStep,
            })
          }
          updateCurrentState((prev) => ({
            ...prev,
            errorMessage: failureMessage,
            appError: null,
            isLoading: false,
          }))
          return
        }

        if (!shouldKeepPolling(nextSession)) {
          updateCurrentState((prev) => ({
            ...prev,
            errorMessage: null,
            appError: null,
            isLoading: false,
          }))
          return
        }

        attemptsRef.current += 1
        const elapsedMs = Date.now() - startedAt

        if (elapsedMs >= POLLING_WARNING_THRESHOLD_MS && !hasWarnedSlowPolling) {
          hasWarnedSlowPolling = true
          trackVercelEvent('ai_planning_question_polling_slow', {
            projectId,
            source: 'planning_session_polling',
            phase: 'polling_slow',
            feature: 'ai_planning',
            checkPoint: 'pt1_question_generation',
            flow: 'ai_planning',
            step: 'pt1_question_generation',
            traceId,
            errorCategory: 'timeout_error',
            errorMessage: 'PT1 질문 생성 polling 2분 초과',
            pollingAttempts: attemptsRef.current,
            pollingElapsedMs: elapsedMs,
            planningStatus: nextSession.planningStatus,
            projectStatus: nextSession.projectStatus,
            currentStep: nextSession.currentStep,
            clarifyingQuestionCount: nextSession.clarifyingQuestions.length,
          })
        }

        if (elapsedMs >= POLLING_MAX_DURATION_MS) {
          const timeoutMessage = 'PT1 질문 생성 시간이 초과되었습니다.'
          const failureKey = `${projectId}:pt1_question_generation:timeout`
          if (!trackedPlanningSessionFailureRef.current.has(failureKey)) {
            trackedPlanningSessionFailureRef.current.add(failureKey)
            trackVercelEvent('ai_planning_question_failed', {
              projectId,
              source: 'planning_session_polling',
              phase: 'polling_timeout',
              feature: 'ai_planning',
              checkPoint: 'pt1_question_generation',
              flow: 'ai_planning',
              step: 'pt1_question_generation',
              traceId,
              errorCategory: 'timeout_error',
              errorMessage: timeoutMessage,
              pollingAttempts: attemptsRef.current,
              pollingElapsedMs: elapsedMs,
              planningStatus: nextSession.planningStatus,
              projectStatus: nextSession.projectStatus,
              currentStep: nextSession.currentStep,
              clarifyingQuestionCount: nextSession.clarifyingQuestions.length,
            })
          }
          updateCurrentState((prev) => ({
            ...prev,
            errorMessage: timeoutMessage,
            appError: null,
            isLoading: false,
          }))
          return
        }

        timeoutId = window.setTimeout(() => {
          void poll()
        }, POLLING_INTERVAL_MS)
      } catch (error) {
        if (cancelled) return

        const workflowState = await getProjectWorkflowState(projectId).catch(() => null)
        if (workflowState && !isPlanningStep(workflowState)) {
          const appError = resolveAppError(error, 'planning_session_fetch')
          const failureKey = `${projectId}:planning_session_fetch:${appError.kind}:workflow_mismatch`
          if (!trackedPlanningSessionFailureRef.current.has(failureKey)) {
            trackedPlanningSessionFailureRef.current.add(failureKey)
            reportOperationalError(error, {
              eventName: 'ai_planning_question_failed',
              appErrorContext: 'planning_session_fetch',
              projectId,
              feature: 'ai_planning',
              checkPoint: 'pt1_question_generation',
              traceId,
              opsProperties: {
                source: 'planning_session_polling',
                phase: 'workflow_mismatch',
                workflowStatus: workflowState.status,
                workflowStep: workflowState.step,
                workflowRawStep: workflowState.rawStep,
              },
            })
          }
          updateCurrentState((prev) => ({
            ...prev,
            errorMessage: `${appError.message}\n현재 프로젝트 단계: ${formatWorkflowState(workflowState)}`,
            appError,
            isLoading: false,
          }))
          return
        }

        const appError = resolveAppError(error, 'planning_session_fetch')
        const failureKey = `${projectId}:planning_session_fetch:${appError.kind}:${appError.message}`
        if (!trackedPlanningSessionFailureRef.current.has(failureKey)) {
          trackedPlanningSessionFailureRef.current.add(failureKey)
          reportOperationalError(error, {
            eventName: 'ai_planning_question_failed',
            appErrorContext: 'planning_session_fetch',
            projectId,
            feature: 'ai_planning',
            checkPoint: 'pt1_question_generation',
            traceId,
            opsProperties: {
              source: 'planning_session_polling',
              phase: 'fetch',
            },
          })
        }
        updateCurrentState((prev) => ({
          ...prev,
          errorMessage: appError.message,
          appError,
          isLoading: false,
        }))
      }
    }

    void poll()

    return () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [enabled, initialSession, projectId, updateCurrentState])

  return useMemo(() => ({
    session: currentState.session,
    isLoading: currentState.isLoading,
    errorMessage: currentState.errorMessage,
    appError: currentState.appError,
    replaceSession,
  }), [
    currentState.appError,
    currentState.errorMessage,
    currentState.isLoading,
    currentState.session,
    replaceSession,
  ])
}
