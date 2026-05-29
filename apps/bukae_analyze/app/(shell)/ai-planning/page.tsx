import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { PageTitle } from '@/components/page/PageTitle'
import { resolveSingleSearchParam } from '@/lib/utils/searchParams'
import { AiPlanningFlow } from '@/features/aiPlanning'
import { FeedbackPrompt, type FeedbackPromptContent } from '@/components/feedback/FeedbackPrompt'
import { buildAnalyzeWorkflowStepPath } from '@/features/analyzeWorkflow/lib/analyzeWorkflowSteps'
import { ReferenceTemplateDragGuideHint } from '@/features/planningSetup/ui/ReferenceTemplateDragGuideHint'
import { noIndexMetadata } from '@/lib/seo'

type AiPlanningMode = 'default' | 'chatbot'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: 'AI 기획',
}

const AI_PLANNING_CHATBOT_FEEDBACK_PROMPT: FeedbackPromptContent = {
  promptId: 'ai-planning-chatbot',
  title: 'AI와 기획을 다듬는 과정은 어땠나요?',
  description: '질문 흐름이나 답변 경험에서 불편했던 점을 알려주시면 기획 품질 개선에 반영할게요.',
}

const AI_PLANNING_FEEDBACK_PROMPT: FeedbackPromptContent = {
  promptId: 'ai-planning',
  title: 'AI 기획 질문이 도움이 됐나요?',
  description: '질문이 모호하거나 답하기 어려운 부분이 있었다면 알려주세요.',
}

function resolveMode(mode: string | null): AiPlanningMode {
  return mode === 'chatbot' ? 'chatbot' : 'default'
}

export default async function AiPlanningPage({
  searchParams,
}: {
  searchParams: Promise<{
    handoff?: string | string[]
    mode?: string | string[]
    projectId?: string | string[]
    generationRequestId?: string | string[]
  }>
}) {
  const { generationRequestId, handoff, mode, projectId } = await searchParams
  const resolvedHandoffId = resolveSingleSearchParam(handoff)
  const resolvedProjectId = resolveSingleSearchParam(projectId)
  const resolvedGenerationRequestId = resolveSingleSearchParam(generationRequestId)

  if (!resolvedProjectId) {
    redirect('/')
  }

  const resolvedMode = resolveMode(resolveSingleSearchParam(mode))

  if (resolvedMode === 'chatbot' && resolvedGenerationRequestId) {
    redirect(buildAnalyzeWorkflowStepPath('/shooting-guide', {
      projectId: resolvedProjectId,
      generationRequestId: resolvedGenerationRequestId,
    }))
  }

  if (resolvedMode === 'chatbot') {
    return (
      <AiPlanningFlow
        projectId={resolvedProjectId}
        mode={resolvedMode}
        generationRequestId={resolvedGenerationRequestId}
        chatbotEntryHandoffId={resolvedHandoffId}
        feedbackPrompt={AI_PLANNING_CHATBOT_FEEDBACK_PROMPT}
      />
    )
  }

  return (
    <div className="relative pt-10">
      <PageTitle
        title="AI 기획"
        description="레퍼런스 영상의 자막과 장면 구조를 바탕으로, 바꿀 항목만 입력해 새 촬영가이드와 자막을 만들어드려요."
        action={<ReferenceTemplateDragGuideHint />}
      />
      <div className="mx-6 mt-6 mb-10 h-px bg-white/40" />
      <div className="mx-6 mb-10">
        <FeedbackPrompt
          projectId={resolvedProjectId}
          content={AI_PLANNING_FEEDBACK_PROMPT}
        />
      </div>
      <AiPlanningFlow
        projectId={resolvedProjectId}
        mode={resolvedMode}
        generationRequestId={resolvedGenerationRequestId}
        chatbotEntryHandoffId={resolvedHandoffId}
      />
    </div>
  )
}
