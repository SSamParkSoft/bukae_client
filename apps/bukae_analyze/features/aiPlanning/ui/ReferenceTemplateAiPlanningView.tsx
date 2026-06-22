'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { ReferenceTemplateWorkspace } from '@/features/planningSetup/ui/ReferenceTemplateWorkspace'
import { useReferenceTemplatePreparation } from '@/features/planningSetup/hooks/state/useReferenceTemplatePreparation'
import { usePlanningSetupSceneTranscripts } from '@/features/planningSetup/hooks/state/usePlanningSetupSceneTranscripts'
import { useAiPlanningStore } from '@/store/useAiPlanningStore'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'

export function ReferenceTemplateAiPlanningView({
  projectId,
}: {
  projectId: string
}) {
  const referenceTemplate = useReferenceTemplatePreparation(projectId)
  const sceneTranscriptState = usePlanningSetupSceneTranscripts(projectId)
  const { startPreparation } = referenceTemplate
  const setNavigationState = useAiPlanningStore((state) => state.setNavigationState)
  const router = useRouter()

  useEffect(() => {
    void startPreparation()
  }, [startPreparation])

  const canProceed = useMemo(() => {
    const draft = referenceTemplate.draft
    if (draft?.selectedCreationMode !== 'reference_template') return false
    if (draft.status !== 'completed' || !draft.result) return false

    if (draft.sceneAdaptationDrafts.length > 0) {
      return draft.sceneAdaptationDrafts.every((scene) => scene.editableScript.trim())
    }

    return false
  }, [referenceTemplate.draft])
  const shouldShowTemplateLoading = (
    !referenceTemplate.draft ||
    referenceTemplate.draft.status === 'idle' ||
    referenceTemplate.isPreparing ||
    (
      referenceTemplate.draft.selectedCreationMode === 'reference_template' &&
      referenceTemplate.draft.status !== 'failed' &&
      !referenceTemplate.draft.result
    )
  )
  const feedbackUrl = useFeedbackUrl({ projectId })

  useEffect(() => {
    setNavigationState({
      stage: canProceed ? 'pt1_ready_for_chatbot' : 'pt1_preparing_questions',
      canProceed,
      nextTarget: 'chatbot',
      planningSessionId: null,
      answeredQuestionIds: [],
      isSavingPt1Answers: false,
    })
  }, [canProceed, setNavigationState])

  return (
    <ReferenceTemplateWorkspace
      draft={referenceTemplate.draft}
      sceneTranscripts={sceneTranscriptState.sceneTranscripts}
      errorMessage={referenceTemplate.errorMessage}
      isLoading={shouldShowTemplateLoading}
      feedbackUrl={feedbackUrl}
      onStartOver={() => {
        clearAnalyzeWorkflowStorage()
        router.push('/')
      }}
      onSceneScriptChange={referenceTemplate.updateSceneEditableScript}
      onSceneOverlayTextChange={referenceTemplate.updateSceneEditableOverlayText}
    />
  )
}
