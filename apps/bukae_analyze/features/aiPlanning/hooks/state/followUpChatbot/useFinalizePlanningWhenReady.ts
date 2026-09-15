'use client'

import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { resolveAppError, type ResolvedAppError } from '@/lib/errors/appError'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import { finalizePlanning } from '@/lib/services/planning'
import type { PlanningSession } from '@/lib/types/domain'
import {
  FOLLOW_UP_ERROR_MESSAGES,
  FOLLOW_UP_STAGE_MESSAGES,
  type FollowUpStageMessage,
} from '../../../lib/followUpChatbot/messages'
import type { ActiveFollowUpQuestion } from '../../../lib/followUpChatbot/questions'
import {
  getErrorMessage,
  resolvePlanningRecovery,
} from '../../../lib/followUpChatbot/recovery'
import { ensureGenerationStarted } from '../../../lib/generationStartCommand'
import { hasFinalizePlanningStarted } from '../../../lib/planningPredicates'
import { waitFinalizedProject, type FinalizedProject } from '../../../lib/planningWorkflow'
import type { RefState, StateSetter } from './planningEffectTypes'

function trackPlanningFinalizePollingSlow(
  projectId: string,
  traceId: string,
  elapsedMs: number
) {
  trackVercelEvent('planning_finalize_polling_slow', {
    projectId,
    source: 'planning_finalize_wait',
    feature: 'ai_planning',
    checkPoint: 'planning_finalize_polling',
    flow: 'ai_planning',
    step: 'ai_planning_answer',
    traceId,
    opsStatus: 'blocked',
    errorCategory: 'timeout_error',
    errorMessage: 'ai-planning에서 polling 2분 초과',
    pollingElapsedMs: elapsedMs,
  })
}

function trackPlanningFinalized(projectId: string, traceId: string) {
  const properties = {
    projectId,
    source: 'follow_up_finalize',
    feature: 'ai_planning',
    checkPoint: 'planning_finalize',
    flow: 'ai_planning',
    step: 'ai_planning_answer',
    traceId,
  }

  trackVercelEvent('planning_completed', properties)
  trackVercelEvent('ai_planning_completed', properties)
}

/** 질문 큐가 소진되고 finalize 조건이 충족되면 최종 기획안을 생성·대기한다. */
export function useFinalizePlanningWhenReady(params: {
  enabled: boolean
  projectId: string
  session: PlanningSession | null
  currentQuestion: ActiveFollowUpQuestion | null
  canFinalizeCurrentPlanning: boolean
  isComplete: boolean
  isReadyForApproval: boolean
  isFinalizingRef: RefState<boolean>  // finalize 중복 실행 방지
  isMountedRef: RefState<boolean>     // unmount 후 setState 방지
  applyFinalizedProject: (finalizedProject: FinalizedProject) => void
  setIsSubmitting: StateSetter<boolean>
  setStageMessage: StateSetter<FollowUpStageMessage>
  setErrorMessage: StateSetter<string | null>
  setFinalizeError: StateSetter<ResolvedAppError | null>
}) {
  const {
    enabled,
    projectId,
    session,
    currentQuestion,
    canFinalizeCurrentPlanning,
    isComplete,
    isReadyForApproval,
    isFinalizingRef,
    isMountedRef,
    applyFinalizedProject,
    setIsSubmitting,
    setStageMessage,
    setErrorMessage,
    setFinalizeError,
  } = params
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled) return
    if (!session) return
    if (currentQuestion || isComplete || isFinalizingRef.current) return
    if (!canFinalizeCurrentPlanning && !isReadyForApproval) return

    isFinalizingRef.current = true
    setFinalizeError(null)

    async function finalizeAndGenerate() {
      const activeSession = session
      if (!activeSession) return
      const traceId = createOperationalTraceId('planning-finalize')

      try {
        setIsSubmitting(true)

        if (!activeSession.readyForApproval && !hasFinalizePlanningStarted(activeSession)) {
          setStageMessage(FOLLOW_UP_STAGE_MESSAGES.finalizing)
          try {
            await finalizePlanning(projectId, {
              planningSessionId: activeSession.planningSessionId ?? '',
            })
          } catch (error) {
            const recovery = await resolvePlanningRecovery(
              projectId,
              error,
              '최종 기획안 생성 요청에 실패했습니다.'
            )
            if (recovery.finalizedProject) {
              await ensureGenerationStarted({
                projectId,
                briefVersionId: recovery.finalizedProject.briefVersionId,
                traceId,
                onGenerationStarted: () => {
                  void invalidateUserPlan(queryClient)
                },
              })
              applyFinalizedProject(recovery.finalizedProject)
              return
            }

            throw new Error(recovery.errorMessage ?? '최종 기획안 생성 요청에 실패했습니다.')
          }
        }

        setStageMessage(FOLLOW_UP_STAGE_MESSAGES.approving)
        const finalizedProject = await waitFinalizedProject(projectId, {
          onPollingWarning: (elapsedMs) => {
            trackPlanningFinalizePollingSlow(projectId, traceId, elapsedMs)
          },
        })

        trackPlanningFinalized(projectId, traceId)
        await ensureGenerationStarted({
          projectId,
          briefVersionId: finalizedProject.briefVersionId,
          traceId,
          onGenerationStarted: () => {
            void invalidateUserPlan(queryClient)
          },
        })
        applyFinalizedProject(finalizedProject)
      } catch (error) {
        if (!isMountedRef.current) return
        const finalizeError = resolveAppError(error, 'generation_start')
        const rawErrorMessage = getErrorMessage(error, '촬영가이드 생성에 실패했습니다.')
        const errorMessage =
          ['beta_trial_exhausted', 'pro_subscription_required'].includes(finalizeError.kind)
            ? FOLLOW_UP_ERROR_MESSAGES.planAccessRequired
            : rawErrorMessage
        const isPollingTimeout = rawErrorMessage.includes('polling 8분 초과')
        const diagnostic = reportOperationalError(error, {
          eventName: 'ai_planning_answer_failed',
          appErrorContext: 'planning_finalize_wait',
          projectId,
          feature: 'ai_planning',
          checkPoint: isPollingTimeout ? 'planning_finalize_polling' : 'planning_finalize',
          traceId,
          opsProperties: {
            source: 'planning_finalize_wait',
            phase: isPollingTimeout ? 'polling_timeout' : 'finalize',
            errorMessage: rawErrorMessage,
            planningSessionId: activeSession.planningSessionId ?? null,
          },
        })

        setFinalizeError(finalizeError)
        setErrorMessage(errorMessage || diagnostic.userMessage)
      } finally {
        if (isMountedRef.current) {
          setIsSubmitting(false)
        }
        isFinalizingRef.current = false
      }
    }

    void finalizeAndGenerate()
  }, [
    applyFinalizedProject,
    canFinalizeCurrentPlanning,
    currentQuestion,
    enabled,
    isComplete,
    isFinalizingRef,
    isMountedRef,
    isReadyForApproval,
    projectId,
    queryClient,
    session,
    setErrorMessage,
    setFinalizeError,
    setIsSubmitting,
    setStageMessage,
  ])
}
