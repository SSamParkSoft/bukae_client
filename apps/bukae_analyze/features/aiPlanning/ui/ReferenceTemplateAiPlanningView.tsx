'use client'

import { useEffect, useMemo } from 'react'
import { ReferenceTemplateWorkspace } from '@/features/planningSetup/ui/ReferenceTemplateWorkspace'
import { useReferenceTemplatePreparation } from '@/features/planningSetup/hooks/state/useReferenceTemplatePreparation'
import { useAiPlanningStore } from '@/store/useAiPlanningStore'

function hasFilledAllSlots(params: {
  slotIds: string[]
  slotValues: Record<string, string>
}): boolean {
  const { slotIds, slotValues } = params
  if (slotIds.length === 0) return true

  return slotIds.every((slotId) => slotValues[slotId]?.trim())
}

export function ReferenceTemplateAiPlanningView({
  projectId,
}: {
  projectId: string
}) {
  const referenceTemplate = useReferenceTemplatePreparation(projectId)
  const { startPreparation } = referenceTemplate
  const setNavigationState = useAiPlanningStore((state) => state.setNavigationState)

  useEffect(() => {
    void startPreparation()
  }, [startPreparation])

  const canProceed = useMemo(() => {
    const draft = referenceTemplate.draft
    if (draft?.selectedCreationMode !== 'reference_template') return false
    if (draft.status !== 'completed' || !draft.result) return false

    return hasFilledAllSlots({
      slotIds: [...draft.aiSlots, ...draft.customSlots].map((slot) => slot.slotId),
      slotValues: draft.slotValues,
    })
  }, [referenceTemplate.draft])

  useEffect(() => {
    setNavigationState({
      stage: canProceed ? 'pt1_ready_for_generation' : 'pt1_preparing_questions',
      canProceed,
      nextTarget: 'shooting-guide',
      planningSessionId: null,
      answeredQuestionIds: [],
      isSavingPt1Answers: false,
    })
  }, [canProceed, setNavigationState])

  return (
    <ReferenceTemplateWorkspace
      draft={referenceTemplate.draft}
      errorMessage={referenceTemplate.errorMessage}
      onRetry={referenceTemplate.retryPreparation}
      onAddCustomSlot={referenceTemplate.addCustomSlotFromSelectedText}
      onSlotValueChange={referenceTemplate.updateSlotValue}
    />
  )
}
