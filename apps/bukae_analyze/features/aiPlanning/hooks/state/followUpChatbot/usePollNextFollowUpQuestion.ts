'use client'

import { useEffect } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { getPlanningSession } from '@/lib/services/planning'
import type { PlanningSession } from '@/lib/types/domain'
import {
  POLLING_MAX_DURATION_MS,
  POLLING_WARNING_THRESHOLD_MS,
} from '@/lib/utils/pollingThresholds'
import {
  FOLLOW_UP_STAGE_MESSAGES,
  type FollowUpStageMessage,
} from '../../../lib/followUpChatbot/messages'
import {
  mapSessionQuestions,
  type ActiveFollowUpQuestion,
} from '../../../lib/followUpChatbot/questions'
import { resolvePlanningRecovery } from '../../../lib/followUpChatbot/recovery'
import { canFinalizePlanning } from '../../../lib/planningPredicates'
import type { FinalizedProject } from '../../../lib/planningWorkflow'
import type { RefState, StateSetter } from './planningEffectTypes'
import {
  getPlanningDebugSnapshot,
  PLANNING_POLLING_LIMIT,
  POLLING_INTERVAL_MS,
  sleep,
} from './planningEffectUtils'

function debugPolling(message: string, context: Record<string, unknown>) {
  if (process.env.NODE_ENV !== 'production') {
    console.warn(message, context)
  }
}

/** 다음 질문이 준비될 때까지 서버를 반복 조회한다. 답변 제출 후 질문 큐가 비었을 때 동작한다. */
export function usePollNextFollowUpQuestion(params: {
  enabled: boolean
  projectId: string
  currentQuestion: ActiveFollowUpQuestion | null
  canFinalizeCurrentPlanning: boolean
  isComplete: boolean
  isReadyForApproval: boolean
  isRevising: boolean
  isInitialRefreshRef: RefState<boolean>  // entry refresh 진행 중 플래그 — refresh 완료 전 폴링 차단
  isPollingRef: RefState<boolean>         // 폴링 중복 실행 방지
  isFinalizingRef: RefState<boolean>      // finalize 진행 중 플래그 — finalize와 폴링이 동시에 실행되지 않도록 막음
  applySession: (nextSession: PlanningSession) => void
  applyFinalizedProject: (finalizedProject: FinalizedProject) => void
  setQuestionQueue: StateSetter<ActiveFollowUpQuestion[]>
  setIsSubmitting: StateSetter<boolean>
  setStageMessage: StateSetter<FollowUpStageMessage>
  setErrorMessage: StateSetter<string | null>
}) {
  const {
    enabled,
    projectId,
    currentQuestion,
    canFinalizeCurrentPlanning,
    isComplete,
    isReadyForApproval,
    isRevising,
    isInitialRefreshRef,
    isPollingRef,
    isFinalizingRef,
    applySession,
    applyFinalizedProject,
    setQuestionQueue,
    setIsSubmitting,
    setStageMessage,
    setErrorMessage,
  } = params

  useEffect(() => {
    const guardSnapshot = {
      projectId,
      enabled,
      initialRefreshing: isInitialRefreshRef.current,
      currentQuestionId: currentQuestion?.questionId ?? null,
      canFinalizeCurrentPlanning,
      isComplete,
      isFinalizing: isFinalizingRef.current,
      isReadyForApproval,
      isPolling: isPollingRef.current,
    }

    if (!enabled) {
      debugPolling('[followUpChatbot] poll skipped: disabled', guardSnapshot)
      return
    }
    if (isInitialRefreshRef.current) {
      debugPolling('[followUpChatbot] poll skipped: entry refresh in progress', guardSnapshot)
      return
    }
    if (currentQuestion && !canFinalizeCurrentPlanning) {
      debugPolling('[followUpChatbot] poll skipped: current question is active', guardSnapshot)
      return
    }
    if (isComplete) {
      debugPolling('[followUpChatbot] poll skipped: complete', guardSnapshot)
      return
    }
    if (isFinalizingRef.current) {
      debugPolling('[followUpChatbot] poll skipped: finalizing', guardSnapshot)
      return
    }
    if (canFinalizeCurrentPlanning) {
      debugPolling('[followUpChatbot] poll skipped: ready to finalize', guardSnapshot)
      return
    }
    if (isReadyForApproval) {
      debugPolling('[followUpChatbot] poll skipped: ready for approval', guardSnapshot)
      return
    }
    if (isPollingRef.current) {
      debugPolling('[followUpChatbot] poll skipped: already polling', guardSnapshot)
      return
    }

    let cancelled = false
    isPollingRef.current = true
    const traceId = createOperationalTraceId('chatbot-next-question-polling')
    const startedAt = Date.now()
    let hasWarnedSlowPolling = false
    debugPolling('[followUpChatbot] poll started', guardSnapshot)

    async function pollPlanning() {
      setIsSubmitting(true)
      setStageMessage(isRevising ? FOLLOW_UP_STAGE_MESSAGES.finalizing : FOLLOW_UP_STAGE_MESSAGES.waitingQuestion)

      for (let i = 0; i < PLANNING_POLLING_LIMIT; i += 1) {
        if (cancelled) return
        const attempt = i + 1

        try {
          const nextSession = await getPlanningSession(projectId)
          applySession(nextSession)
          const nextQuestions = mapSessionQuestions(nextSession)
          const elapsedMs = Date.now() - startedAt
          debugPolling('[followUpChatbot] poll tick resolved', {
            projectId,
            attempt,
            session: getPlanningDebugSnapshot(nextSession),
            mappedQuestionCount: nextQuestions.length,
          })
          if (nextQuestions.length > 0) {
            setQuestionQueue(nextQuestions)
          }

          if (nextSession.failure) {
            throw new Error(
              nextSession.failure.summary ??
              nextSession.failure.message ??
              '기획 상태 조회에 실패했습니다.'
            )
          }

          if (nextQuestions.length > 0) {
            setIsSubmitting(false)
            return
          }

          if (canFinalizePlanning(nextSession) || nextSession.readyForApproval) {
            setIsSubmitting(false)
            return
          }

          if (elapsedMs >= POLLING_WARNING_THRESHOLD_MS && !hasWarnedSlowPolling) {
            hasWarnedSlowPolling = true
            trackVercelEvent('ai_planning_question_polling_slow', {
              projectId,
              source: 'follow_up_chatbot_polling',
              phase: 'polling_slow',
              feature: 'ai_planning',
              checkPoint: 'chatbot_next_question_polling',
              flow: 'ai_planning',
              step: 'chatbot_next_question_polling',
              traceId,
              errorCategory: 'timeout_error',
              errorMessage: 'PT2 질문 준비 polling 2분 초과',
              pollingAttempts: attempt,
              pollingElapsedMs: elapsedMs,
              isRevising,
            })
          }

          if (elapsedMs >= POLLING_MAX_DURATION_MS) {
            break
          }

          await sleep(POLLING_INTERVAL_MS)
        } catch (error) {
          reportOperationalError(error, {
            eventName: 'ai_planning_question_failed',
            appErrorContext: 'planning_session_fetch',
            projectId,
            feature: 'ai_planning',
            checkPoint: 'chatbot_next_question_polling',
            traceId,
            opsProperties: {
              source: 'follow_up_chatbot_polling',
              phase: 'fetch',
              pollingAttempts: attempt,
              pollingElapsedMs: Date.now() - startedAt,
              isRevising,
            },
          })
          const recovery = await resolvePlanningRecovery(
            projectId,
            error,
            '기획 상태 조회에 실패했습니다.'
          )
          if (recovery.finalizedProject) {
            applyFinalizedProject(recovery.finalizedProject)
            setIsSubmitting(false)
            return
          }

          setErrorMessage(recovery.errorMessage)
          setIsSubmitting(false)
          return
        }
      }

      const timeoutMessage = 'PT2 질문 준비 시간이 초과되었습니다.'
      const timeoutElapsedMs = Date.now() - startedAt
      trackVercelEvent('ai_planning_question_failed', {
        projectId,
        source: 'follow_up_chatbot_polling',
        phase: 'polling_timeout',
        feature: 'ai_planning',
        checkPoint: 'chatbot_next_question_polling',
        flow: 'ai_planning',
        step: 'chatbot_next_question_polling',
        traceId,
        errorCategory: 'timeout_error',
        errorMessage: timeoutMessage,
        pollingAttempts: PLANNING_POLLING_LIMIT,
        pollingElapsedMs: timeoutElapsedMs,
        isRevising,
      })
      setErrorMessage(timeoutMessage)
      setIsSubmitting(false)
    }

    void pollPlanning().finally(() => {
      isPollingRef.current = false
    })

    return () => {
      cancelled = true
      isPollingRef.current = false
    }
  }, [
    applyFinalizedProject,
    applySession,
    canFinalizeCurrentPlanning,
    currentQuestion,
    enabled,
    isComplete,
    isFinalizingRef,
    isInitialRefreshRef,
    isPollingRef,
    isReadyForApproval,
    isRevising,
    projectId,
    setErrorMessage,
    setIsSubmitting,
    setQuestionQueue,
    setStageMessage,
  ])
}
