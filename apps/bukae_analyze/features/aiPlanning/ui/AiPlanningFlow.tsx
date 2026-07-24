'use client'

import { useEffect } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { createAppError } from '@/lib/errors/appError'
import { InsufficientCreditErrorGate } from '@/components/errors/InsufficientCreditErrorGate'
import { useAiPlanningRouter } from '@/features/aiPlanning/hooks/state/useAiPlanningRouter'
import { useReferenceTemplatePreparation } from '@/features/planningSetup/hooks/state/useReferenceTemplatePreparation'
import { FollowUpPlanningView } from './FollowUpPlanningView'
import { PlanningSessionError } from './PlanningSessionError'
import { PlanningSessionLoading } from './PlanningSessionLoading'
import { Pt1PlanningView } from './Pt1PlanningView'
import { ReferenceTemplateAiPlanningView } from './ReferenceTemplateAiPlanningView'
import type { FeedbackPromptContent } from '@/components/feedback/FeedbackPrompt'

type AiPlanningMode = 'default' | 'chatbot'

export function AiPlanningFlow({
  projectId,
  mode,
  generationRequestId,
  chatbotEntryHandoffId,
  feedbackPrompt,
}: {
  projectId: string
  mode: AiPlanningMode
  generationRequestId: string | null
  chatbotEntryHandoffId?: string | null
  feedbackPrompt?: FeedbackPromptContent
}) {
  const referenceTemplate = useReferenceTemplatePreparation(projectId)

  if (mode !== 'chatbot' && referenceTemplate.draft?.selectedCreationMode === 'reference_template') {
    return <ReferenceTemplateAiPlanningView projectId={projectId} />
  }

  return (
    <DefaultAiPlanningFlow
      projectId={projectId}
      mode={mode}
      generationRequestId={generationRequestId}
      chatbotEntryHandoffId={chatbotEntryHandoffId}
      feedbackPrompt={feedbackPrompt}
    />
  )
}

function DefaultAiPlanningFlow({
  projectId,
  mode,
  generationRequestId,
  chatbotEntryHandoffId,
  feedbackPrompt,
}: {
  projectId: string
  mode: AiPlanningMode
  generationRequestId: string | null
  chatbotEntryHandoffId?: string | null
  feedbackPrompt?: FeedbackPromptContent
}) {
  const { pt1, chatbot, stage } = useAiPlanningRouter({
    projectId,
    isChatbotMode: mode === 'chatbot',
    generationRequestId,
    chatbotEntryHandoffId: chatbotEntryHandoffId ?? null,
  })

  useEffect(() => {
    trackVercelEvent('ai_planning_page_viewed', {
      projectId,
      flow: 'ai_planning',
      step: 'ai_planning_answer',
      mode,
      generationRequestId,
    })
  }, [generationRequestId, mode, projectId])

  if (mode === 'chatbot') {
    if (chatbot.errorMessage) {
      if (chatbot.finalizeError) {
        return (
          <InsufficientCreditErrorGate
            error={chatbot.finalizeError}
            fallback={<PlanningSessionError message={chatbot.errorMessage} />}
            onDismiss={chatbot.dismissFinalizeError}
          >
            <FollowUpPlanningView
              data={chatbot}
              projectId={projectId}
              feedbackPrompt={feedbackPrompt}
            />
          </InsufficientCreditErrorGate>
        )
      }

      return <PlanningSessionError message={chatbot.errorMessage} />
    }

    return (
      <FollowUpPlanningView
        data={chatbot}
        projectId={projectId}
        feedbackPrompt={feedbackPrompt}
      />
    )
  }
  if (pt1.errorMessage) return <PlanningSessionError message={pt1.errorMessage} appError={pt1.appError} />
  if (pt1.saveError) return <PlanningSessionError message={pt1.saveError.message} appError={pt1.saveError} />
  if (stage === 'pt1_preparing_questions') return <PlanningSessionLoading />
  if (stage === 'planning_unavailable') return <PlanningSessionError message='생성된 PT1 질문이 없습니다. 기획 프리세팅 제출 상태를 확인해 주세요.' appError={createAppError('invalid_project_state', 'planning_session_fetch')} />

  return <Pt1PlanningView {...pt1.viewProps} />
}
