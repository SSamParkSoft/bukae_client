'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { ReferenceTemplateWorkspace } from '@/features/planningSetup/ui/ReferenceTemplateWorkspace'
import { useReferenceTemplatePreparation } from '@/features/planningSetup/hooks/state/useReferenceTemplatePreparation'
import { useAiPlanningStore } from '@/store/useAiPlanningStore'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { useFeedbackUrl } from '@/lib/hooks/useFeedbackUrl'
import type { ReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'
import type { ReferenceTemplateSlot } from '@/lib/types/domain'

function hasFilledAllSlots(params: {
  slotIds: string[]
  slotValues: Record<string, string>
}): boolean {
  const { slotIds, slotValues } = params
  if (slotIds.length === 0) return true

  return slotIds.every((slotId) => slotValues[slotId]?.trim())
}

function getMissingSlotIds(params: {
  slotIds: string[]
  slotValues: Record<string, string>
}): string[] {
  const { slotIds, slotValues } = params
  return slotIds.filter((slotId) => !slotValues[slotId]?.trim())
}

function normalizePlaceholderToken(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const innerText = trimmed.replace(/^\[|\]$/g, '').trim()
  if (!innerText) return null

  return `[${innerText}]`
}

function isSlotVisibleInFramework(slot: ReferenceTemplateSlot, frameworkText: string): boolean {
  const originalText = slot.originalText.trim()
  if (originalText && frameworkText.includes(originalText)) return true

  return [slot.label, slot.originalText]
    .map(normalizePlaceholderToken)
    .some((token) => Boolean(token && frameworkText.includes(token)))
}

function getRequiredSlotIds(draft: ReferenceTemplateDraft): string[] {
  const framework = draft.result?.displayFramework ?? []
  const frameworkText = framework
    .map((block) => block.body)
    .join('\n')
  const frameworkSlotIds = new Set(
    framework.flatMap((block) => block.slotIds ?? [])
  )
  if (frameworkSlotIds.size > 0) {
    return [...draft.aiSlots, ...draft.customSlots]
      .filter((slot) => (
        slot.source === 'custom'
          ? isSlotVisibleInFramework(slot, frameworkText)
          : frameworkSlotIds.has(slot.slotId) && isSlotVisibleInFramework(slot, frameworkText)
      ))
      .map((slot) => slot.slotId)
  }

  if (!frameworkText.trim()) return []

  const slots = [...draft.aiSlots, ...draft.customSlots]
  const visibleSlots = slots.filter((slot) => isSlotVisibleInFramework(slot, frameworkText))

  return (visibleSlots.length > 0 ? visibleSlots : slots)
    .map((slot) => slot.slotId)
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

  useEffect(() => {
    void startPreparation()
  }, [startPreparation])

  const canProceed = useMemo(() => {
    const draft = referenceTemplate.draft
    if (draft?.selectedCreationMode !== 'reference_template') return false
    if (draft.status !== 'completed' || !draft.result) return false

    return hasFilledAllSlots({
      slotIds: getRequiredSlotIds(draft),
      slotValues: draft.slotValues,
    })
  }, [referenceTemplate.draft])
  useEffect(() => {
    const draft = referenceTemplate.draft
    const framework = draft?.result?.displayFramework ?? []
    const frameworkText = framework.map((block) => block.body).join('\n')
    const slots = draft ? [...draft.aiSlots, ...draft.customSlots] : []
    const requiredSlotIds = draft ? getRequiredSlotIds(draft) : []
    const missingSlotIds = draft
      ? getMissingSlotIds({ slotIds: requiredSlotIds, slotValues: draft.slotValues })
      : []
    const slotDiagnostics = slots.map((slot) => ({
      slotId: slot.slotId,
      label: slot.label,
      source: slot.source,
      originalText: slot.originalText,
      value: draft?.slotValues[slot.slotId] ?? '',
      hasValue: Boolean(draft?.slotValues[slot.slotId]?.trim()),
      isRequired: requiredSlotIds.includes(slot.slotId),
      isMissing: missingSlotIds.includes(slot.slotId),
      visibleInFramework: isSlotVisibleInFramework(slot, frameworkText),
    }))
    const blockers = [
      !draft ? 'draft_missing' : null,
      draft?.selectedCreationMode !== 'reference_template' ? 'selected_creation_mode_is_not_reference_template' : null,
      draft && draft.status !== 'completed' ? 'draft_status_is_not_completed' : null,
      draft && !draft.result ? 'draft_result_missing' : null,
      missingSlotIds.length > 0 ? 'required_slots_missing_values' : null,
    ].filter(Boolean)

    console.warn('[reference-template-next-step] proceed state', {
      canProceed,
      blockers,
      projectId,
      draftStatus: draft?.status ?? null,
      selectedCreationMode: draft?.selectedCreationMode ?? null,
      hasResult: Boolean(draft?.result),
      displayFrameworkBlockCount: framework.length,
      requiredSlotCount: requiredSlotIds.length,
      requiredSlotIds,
      missingSlotIds,
      slotValueKeys: Object.keys(draft?.slotValues ?? {}),
      slotDiagnostics,
    })
  }, [canProceed, projectId, referenceTemplate.draft])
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
      errorMessage={referenceTemplate.errorMessage}
      isLoading={shouldShowTemplateLoading}
      feedbackUrl={feedbackUrl}
      onStartOver={() => {
        clearAnalyzeWorkflowStorage()
        router.push('/')
      }}
      onAddCustomSlot={referenceTemplate.addCustomSlotFromSelectedText}
      onRemoveSelectedText={referenceTemplate.removeSelectedTextFromFramework}
      onUndoLastEdit={referenceTemplate.undoLastEdit}
      onResetEdits={referenceTemplate.resetEdits}
      onSlotValueChange={referenceTemplate.updateSlotValue}
    />
  )
}
