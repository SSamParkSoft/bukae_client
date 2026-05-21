'use client'

import { useEffect } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { startGenerationFromCommand } from '@/lib/services/generations'
import { finalizePlanning } from '@/lib/services/planning'
import type { PlanningSession } from '@/lib/types/domain'
import { storeGenerationRequestId, getStoredGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'
import {
  FOLLOW_UP_STAGE_MESSAGES,
  type FollowUpStageMessage,
} from '../../../lib/followUpChatbot/messages'
import type { ActiveFollowUpQuestion } from '../../../lib/followUpChatbot/questions'
import {
  getErrorMessage,
  resolvePlanningRecovery,
} from '../../../lib/followUpChatbot/recovery'
import { hasFinalizePlanningStarted } from '../../../lib/planningPredicates'
import { waitFinalizedProject, type FinalizedProject } from '../../../lib/planningWorkflow'
import type { RefState, StateSetter } from './planningEffectTypes'

async function ensureGenerationStarted(
  projectId: string,
  finalizedProject: FinalizedProject,
  traceId: string
): Promise<string> {
  const storedGenerationRequestId = getStoredGenerationRequestId(
    projectId,
    finalizedProject.briefVersionId
  )
  if (storedGenerationRequestId) return storedGenerationRequestId

  const generation = await startGenerationFromCommand(projectId, {
    briefVersionId: finalizedProject.briefVersionId,
    generationMode: 'single',
    variantCount: 1,
  })

  storeGenerationRequestId(
    projectId,
    generation.generationRequestId,
    finalizedProject.briefVersionId
  )
  markWorkflowStepCompleted(projectId, 'generation')
  trackVercelEvent('generation_started', {
    projectId,
    source: 'follow_up_finalize',
    feature: 'generation',
    checkPoint: 'generation_start',
    flow: 'shooting_guide',
    step: 'shooting_guide_generation',
    traceId,
    mode: 'single',
  })

  return generation.generationRequestId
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
  } = params

  useEffect(() => {
    if (!enabled) return
    if (!session) return
    if (currentQuestion || isComplete || isFinalizingRef.current) return
    if (!canFinalizeCurrentPlanning && !isReadyForApproval) return

    isFinalizingRef.current = true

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
              await ensureGenerationStarted(projectId, recovery.finalizedProject, traceId)
              applyFinalizedProject(recovery.finalizedProject)
              return
            }

            throw new Error(recovery.errorMessage ?? '최종 기획안 생성 요청에 실패했습니다.')
          }
        }

        setStageMessage(FOLLOW_UP_STAGE_MESSAGES.approving)
        const finalizedProject = await waitFinalizedProject(projectId, {
          onPollingWarning: (elapsedMs) => {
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
          },
        })

        trackVercelEvent('planning_completed', {
          projectId,
          source: 'follow_up_finalize',
          feature: 'ai_planning',
          checkPoint: 'planning_finalize',
          flow: 'ai_planning',
          step: 'ai_planning_answer',
          traceId,
        })
        trackVercelEvent('ai_planning_completed', {
          projectId,
          source: 'follow_up_finalize',
          feature: 'ai_planning',
          checkPoint: 'planning_finalize',
          flow: 'ai_planning',
          step: 'ai_planning_answer',
          traceId,
        })
        await ensureGenerationStarted(projectId, finalizedProject, traceId)
        applyFinalizedProject(finalizedProject)
      } catch (error) {
        if (!isMountedRef.current) return
        const errorMessage = getErrorMessage(error, '촬영가이드 생성에 실패했습니다.')
        const isPollingTimeout = errorMessage.includes('polling 5분 초과')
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
            errorMessage,
            planningSessionId: activeSession.planningSessionId ?? null,
          },
        })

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
    session,
    setErrorMessage,
    setIsSubmitting,
    setStageMessage,
  ])
}
