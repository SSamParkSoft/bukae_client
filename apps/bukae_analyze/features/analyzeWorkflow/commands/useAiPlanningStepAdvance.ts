'use client'

import { useRouter } from 'next/navigation'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { createAppError, resolveAppError } from '@/lib/errors/appError'
import { startGenerationFromCommand } from '@/lib/services/generations'
import { createChatbotEntryHandoff } from '@/features/aiPlanning/lib/chatbotEntryHandoffStorage'
import { useAiPlanningStore } from '@/store/useAiPlanningStore'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'
import type { AnalyzeWorkflowRouteState } from '@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowRouteState'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { storeGenerationRequestId } from '@/lib/storage/generationRequestStorage'

export interface AiPlanningStepAdvanceState {
  canProceedAiPlanning: boolean
  isAdvancingAiPlanning: boolean
  advanceAiPlanningToNextWorkflowStep: (nextPath: string) => Promise<void>
}

export function useAiPlanningStepAdvance(
  routeState: AnalyzeWorkflowRouteState
): AiPlanningStepAdvanceState {
  const router = useRouter()
  const {
    projectId,
    generationRequestId,
    isChatbotMode,
  } = routeState
  const canProceedAiPlanning = useAiPlanningStore((state) => state.canProceed)
  const isAdvancingAiPlanning = useAiPlanningStore((state) => state.isAdvancing)
  const aiPlanningNextTarget = useAiPlanningStore((state) => state.nextTarget)
  const planningSessionId = useAiPlanningStore((state) => state.planningSessionId)
  const briefVersionId = useAiPlanningStore((state) => state.briefVersionId)
  const answeredQuestionIds = useAiPlanningStore((state) => state.answeredQuestionIds)
  const setAdvancingAiPlanning = useAiPlanningStore((state) => state.setAdvancing)
  const setAdvanceError = useAiPlanningStore((state) => state.setAdvanceError)

  async function advanceAiPlanningToNextWorkflowStep(nextPath: string) {
    if (!projectId || isAdvancingAiPlanning) return
    if (!canProceedAiPlanning && !generationRequestId) return

    setAdvancingAiPlanning(true)
    setAdvanceError(null)

    try {
      if (generationRequestId) {
        await startGenerationOnceAndOpenShootingGuide(nextPath)
        return
      }

      if (aiPlanningNextTarget === 'chatbot') {
        openFollowUpChatbotWorkspace()
        return
      }

      if (aiPlanningNextTarget === 'shooting-guide') {
        await startGenerationOnceAndOpenShootingGuide(nextPath)
        return
      }
    } catch (error) {
      setAdvanceError(resolveAppError(
        error,
        aiPlanningNextTarget === 'chatbot'
          ? 'planning_workspace_entry'
          : 'generation_start'
      ))
    } finally {
      setAdvancingAiPlanning(false)
    }
  }

  function openFollowUpChatbotWorkspace() {
    if (!planningSessionId) {
      throw new Error('후속 질문 세션 정보가 없습니다.')
    }

    const handoffId = createChatbotEntryHandoff({
      projectId: projectId!,
      planningSessionId,
      answeredQuestionIds,
    })

    if (!handoffId) {
      throw new Error('후속 질문 진입 정보를 저장하지 못했습니다.')
    }

    const params = new URLSearchParams({ projectId: projectId! })
    params.set('mode', 'chatbot')
    params.set('handoff', handoffId)
    markWorkflowStepCompleted(projectId!, 'planning')
    router.push(`/ai-planning?${params.toString()}`)
  }

  async function startGenerationOnceAndOpenShootingGuide(nextPath: string) {
    if (generationRequestId) {
      storeGenerationRequestId(projectId!, generationRequestId)
      trackVercelEvent('planning_completed', {
        projectId: projectId!,
        source: 'ai_planning_step_advance',
        flow: 'ai_planning',
        step: 'ai_planning_answer',
        target: 'shooting_guide',
        reused_generation_request: true,
      })
      trackVercelEvent('ai_planning_completed', {
        projectId: projectId!,
        source: 'ai_planning_step_advance',
        flow: 'ai_planning',
        step: 'ai_planning_answer',
        target: 'shooting_guide',
        reused_generation_request: true,
      })
      markWorkflowStepCompleted(projectId!, 'generation')
      router.push(buildAnalyzeWorkflowStepPath(nextPath, { projectId, generationRequestId }))
      return
    }

    if (isChatbotMode) {
      const activeBriefVersionId = briefVersionId?.trim() || null

      if (activeBriefVersionId) {
        const generation = await startGenerationFromCommand(projectId!, {
          briefVersionId: activeBriefVersionId,
          generationMode: 'single',
          variantCount: 1,
        })
        trackVercelEvent('planning_completed', {
          projectId: projectId!,
          source: 'ai_planning_step_advance',
          flow: 'ai_planning',
          step: 'ai_planning_answer',
          target: 'shooting_guide',
        })
        trackVercelEvent('ai_planning_completed', {
          projectId: projectId!,
          source: 'ai_planning_step_advance',
          flow: 'ai_planning',
          step: 'ai_planning_answer',
          target: 'shooting_guide',
        })
        trackVercelEvent('generation_started', {
          projectId: projectId!,
          source: 'ai_planning_step_advance',
          flow: 'shooting_guide',
          step: 'shooting_guide_generation',
          mode: 'single',
        })
        storeGenerationRequestId(projectId, generation.generationRequestId)
        markWorkflowStepCompleted(projectId!, 'generation')
        router.push(buildAnalyzeWorkflowStepPath(nextPath, {
          projectId,
          generationRequestId: generation.generationRequestId,
        }))
        return
      }

      setAdvanceError(createAppError('invalid_project_state', 'generation_start'))
      return
    }

    trackVercelEvent('planning_completed', {
      projectId: projectId!,
      source: 'ai_planning_step_advance',
      flow: 'ai_planning',
      step: 'ai_planning_answer',
      target: 'shooting_guide',
    })
    trackVercelEvent('ai_planning_completed', {
      projectId: projectId!,
      source: 'ai_planning_step_advance',
      flow: 'ai_planning',
      step: 'ai_planning_answer',
      target: 'shooting_guide',
    })
    router.push(buildAnalyzeWorkflowStepPath(nextPath, { projectId }))
  }

  return {
    canProceedAiPlanning,
    isAdvancingAiPlanning,
    advanceAiPlanningToNextWorkflowStep,
  }
}
