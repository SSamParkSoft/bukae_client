'use client'

import { useEffect, useMemo } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ReferenceTemplateWorkspace } from '@/features/planningSetup/ui/ReferenceTemplateWorkspace'
import { useReferenceTemplatePreparation } from '@/features/planningSetup/hooks/state/useReferenceTemplatePreparation'
import { useAiPlanningStore } from '@/store/useAiPlanningStore'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { buildFeedbackUrl } from '@/lib/utils/feedbackUrl'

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
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()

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
  const feedbackUrl = useMemo(
    () =>
      buildFeedbackUrl(
        {
          formUrl: process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL,
          currentPageEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_CURRENT_PAGE_ENTRY_ID,
          projectIdEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_PROJECT_ID_ENTRY_ID,
          userNameEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_NAME_ENTRY_ID,
          userEmailEntryId: process.env.NEXT_PUBLIC_FEEDBACK_FORM_USER_EMAIL_ENTRY_ID,
        },
        {
          pathname,
          search: queryString,
          projectId,
        }
      ),
    [pathname, projectId, queryString]
  )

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
      errorMessage={referenceTemplate.errorMessage}
      isLoading={shouldShowTemplateLoading}
      feedbackUrl={feedbackUrl}
      onStartOver={() => {
        clearAnalyzeWorkflowStorage()
        router.push('/')
      }}
      onAddCustomSlot={referenceTemplate.addCustomSlotFromSelectedText}
      onSlotValueChange={referenceTemplate.updateSlotValue}
    />
  )
}
