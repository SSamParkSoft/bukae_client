'use client'

import { useRouter } from 'next/navigation'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { createAppError, resolveAppError } from '@/lib/errors/appError'
import { createChatbotEntryHandoff } from '@/features/aiPlanning/lib/chatbotEntryHandoffStorage'
import { useAiPlanningStore } from '@/store/useAiPlanningStore'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'
import type { AnalyzeWorkflowRouteState } from '@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowRouteState'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { getStoredGenerationRequestId, storeGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import { postPlanningMessage } from '@/lib/services/planning'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
} from '@/lib/storage/referenceTemplateStorage'

type AiPlanningNextTarget = 'chatbot' | 'shooting-guide' | null

export interface AiPlanningStepAdvanceState {
  canProceedAiPlanning: boolean
  isAdvancingAiPlanning: boolean
  advanceAiPlanningToNextWorkflowStep: (nextPath: string) => Promise<void>
}

function shouldOpenStoredGenerationRoute(params: {
  isChatbotMode: boolean
  nextTarget: AiPlanningNextTarget
}): boolean {
  return params.isChatbotMode && params.nextTarget === 'shooting-guide'
}

function getAdvanceErrorContext(nextTarget: AiPlanningNextTarget) {
  return nextTarget === 'chatbot'
    ? 'planning_workspace_entry'
    : 'generation_start'
}

function buildFollowUpChatbotPath(projectId: string, handoffId?: string | null): string {
  const params = new URLSearchParams({ projectId })
  params.set('mode', 'chatbot')
  if (handoffId) {
    params.set('handoff', handoffId)
  }

  return `/ai-planning?${params.toString()}`
}

function buildShootingGuideGenerationPath(
  nextPath: string,
  projectId: string,
  generationRequestId: string
): string {
  return buildAnalyzeWorkflowStepPath(nextPath, {
    projectId,
    generationRequestId,
  })
}

function trackAiPlanningCompletion(params: {
  projectId: string
  reusedGenerationRequest?: boolean
}) {
  const {
    projectId,
    reusedGenerationRequest = false,
  } = params
  const properties = {
    projectId,
    source: 'ai_planning_step_advance',
    flow: 'ai_planning',
    step: 'ai_planning_answer',
    target: 'shooting_guide',
    ...(reusedGenerationRequest ? { reused_generation_request: true } : {}),
  }

  trackVercelEvent('planning_completed', properties)
  trackVercelEvent('ai_planning_completed', properties)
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
  const answeredQuestionIds = useAiPlanningStore((state) => state.answeredQuestionIds)
  const setAdvancingAiPlanning = useAiPlanningStore((state) => state.setAdvancing)
  const setAdvanceError = useAiPlanningStore((state) => state.setAdvanceError)
  const setChatbotInitialSession = useAiPlanningStore((state) => state.setChatbotInitialSession)

  async function advanceAiPlanningToNextWorkflowStep(nextPath: string) {
    if (!projectId || isAdvancingAiPlanning) return
    if (!canProceedAiPlanning && !generationRequestId) return

    if (shouldOpenStoredGenerationRoute({
      isChatbotMode,
      nextTarget: aiPlanningNextTarget,
    })) {
      openStoredGenerationShootingGuide(nextPath)
      return
    }

    setAdvancingAiPlanning(true)
    setAdvanceError(null)

    try {
      if (aiPlanningNextTarget === 'chatbot') {
        await persistReferenceTemplateSlotValuesIfNeeded()
        openFollowUpChatbotWorkspace()
        return
      }

      if (generationRequestId) {
        await startGenerationOnceAndOpenShootingGuide(nextPath)
        return
      }

      if (aiPlanningNextTarget === 'shooting-guide') {
        await startGenerationOnceAndOpenShootingGuide(nextPath)
        return
      }
    } catch (error) {
      setAdvanceError(resolveAppError(
        error,
        getAdvanceErrorContext(aiPlanningNextTarget)
      ))
    } finally {
      setAdvancingAiPlanning(false)
    }
  }

  function openFollowUpChatbotWorkspace() {
    if (!planningSessionId) {
      markWorkflowStepCompleted(projectId!, 'planning')
      router.push(buildFollowUpChatbotPath(projectId!))
      return
    }

    const handoffId = createChatbotEntryHandoff({
      projectId: projectId!,
      planningSessionId,
      answeredQuestionIds,
    })

    if (!handoffId) {
      throw new Error('후속 질문 진입 정보를 저장하지 못했습니다.')
    }

    markWorkflowStepCompleted(projectId!, 'planning')
    router.push(buildFollowUpChatbotPath(projectId!, handoffId))
  }

  async function persistReferenceTemplateSlotValuesIfNeeded() {
    if (!projectId) return
    const draft = getStoredReferenceTemplateDraft(projectId)
    if (draft?.selectedCreationMode !== 'reference_template') return

    const slotValues = Object.fromEntries(
      Object.entries(draft.slotValues)
        .map(([key, value]) => [key, value.trim()] as const)
        .filter(([, value]) => value.length > 0)
    )
    const referenceTemplatePayload = buildReferenceTemplateGenerationPayload(draft)

    const nextSession = await postPlanningMessage(projectId, {
      message: '레퍼런스 템플릿 바꿀 항목 입력을 planning 입력으로 제출합니다.',
      messageType: 'reference_template_slot_values',
      payload: {
        event_type: 'reference_template_slot_values',
        answer_source: 'reference_template',
        reference_template_preparation_id: draft.preparationId,
        referenceTemplatePreparationId: draft.preparationId,
        slot_values: slotValues,
        slotValues,
        custom_slots: draft.customSlots,
        customSlots: draft.customSlots,
        reference_template_payload: referenceTemplatePayload,
        referenceTemplatePayload: referenceTemplatePayload,
      },
    })
    setChatbotInitialSession(nextSession)
  }

  function openStoredGenerationShootingGuide(nextPath: string) {
    setAdvanceError(null)
    if (!projectId) return
    if (getStoredReferenceTemplateDraft(projectId)?.selectedCreationMode === 'reference_template') {
      router.push(buildAnalyzeWorkflowStepPath(nextPath, { projectId }))
      return
    }

    const storedGenerationRequestId = getStoredGenerationRequestId(projectId)
    if (!storedGenerationRequestId) {
      setAdvanceError(createAppError('invalid_project_state', 'generation_start'))
      return
    }

    router.push(buildShootingGuideGenerationPath(
      nextPath,
      projectId,
      storedGenerationRequestId
    ))
  }

  async function startGenerationOnceAndOpenShootingGuide(nextPath: string) {
    const shouldStartReferenceTemplateGeneration = (
      getStoredReferenceTemplateDraft(projectId!)?.selectedCreationMode === 'reference_template'
    )

    if (generationRequestId && !shouldStartReferenceTemplateGeneration) {
      storeGenerationRequestId(projectId!, generationRequestId)
      trackAiPlanningCompletion({
        projectId: projectId!,
        reusedGenerationRequest: true,
      })
      markWorkflowStepCompleted(projectId!, 'generation')
      router.push(buildShootingGuideGenerationPath(
        nextPath,
        projectId!,
        generationRequestId
      ))
      return
    }

    if (isChatbotMode) {
      openStoredGenerationShootingGuide(nextPath)
      return
    }

    trackAiPlanningCompletion({ projectId: projectId! })
    router.push(buildAnalyzeWorkflowStepPath(nextPath, { projectId }))
  }

  return {
    canProceedAiPlanning,
    isAdvancingAiPlanning,
    advanceAiPlanningToNextWorkflowStep,
  }
}
