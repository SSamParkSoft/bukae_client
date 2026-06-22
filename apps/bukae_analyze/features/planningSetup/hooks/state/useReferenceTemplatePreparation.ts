'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getReferenceTemplatePreparation,
  startReferenceTemplatePreparation,
} from '@/lib/services/referenceTemplatePreparations'
import {
  getStoredReferenceTemplateDraft,
  patchStoredReferenceTemplateDraft,
  recordCustomSlotAddedToReferenceTemplateDraft,
  removeTextFromReferenceTemplateDraft,
  resetReferenceTemplateDraftEdits,
  setReferenceTemplateScriptSourceChoice,
  storeReferenceTemplatePreparation,
  type ReferenceTemplateDraft,
  undoLastReferenceTemplateDraftEdit,
  updateReferenceTemplateSceneEditableOverlayText,
  updateReferenceTemplateSceneEditableScript,
} from '@/lib/storage/referenceTemplateStorage'
import { clearStoredGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import type {
  CreationMode,
  ReferenceTemplateScriptSourceChoice,
  ReferenceTemplateSlot,
} from '@/lib/types/domain'

function createCustomSlot(selectedText: string, customSlotNumber: number): ReferenceTemplateSlot {
  const now = Date.now()

  return {
    slotId: `custom-${now}`,
    label: `[사용자 지정 ${customSlotNumber}]`,
    guide: '변경할 내용을 입력해주세요.',
    originalText: selectedText.trim(),
    source: 'custom',
  }
}

function isPendingStatus(status: ReferenceTemplateDraft['status']): boolean {
  return status === 'pending' || status === 'running'
}

export function useReferenceTemplatePreparation(projectId: string) {
  const [draft, setDraft] = useState<ReferenceTemplateDraft | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    setDraft(getStoredReferenceTemplateDraft(projectId))
  }, [projectId])

  const selectCreationMode = useCallback((mode: CreationMode) => {
    setErrorMessage(null)
    const nextDraft = patchStoredReferenceTemplateDraft(projectId, {
      selectedCreationMode: mode,
    })
    setDraft(nextDraft)
  }, [projectId])

  const selectScriptSourceChoice = useCallback((choice: ReferenceTemplateScriptSourceChoice) => {
    setErrorMessage(null)
    const nextDraft = setReferenceTemplateScriptSourceChoice(projectId, choice)
    setDraft(nextDraft)
  }, [projectId])

  const startPreparation = useCallback(async () => {
    const currentDraft = getStoredReferenceTemplateDraft(projectId)
    if (currentDraft?.selectedCreationMode !== 'reference_template') return
    if (isPendingStatus(currentDraft.status)) {
      setDraft(currentDraft)
      return
    }
    if (currentDraft.preparationId || currentDraft.result) {
      setDraft(currentDraft)
      return
    }

    const pendingDraft = patchStoredReferenceTemplateDraft(projectId, {
      status: 'pending',
    })
    setDraft(pendingDraft)

    try {
      const preparation = await startReferenceTemplatePreparation(projectId, {
        ...(currentDraft.scriptSourceChoice
          ? { scriptSourceChoice: currentDraft.scriptSourceChoice }
          : {}),
      })
      if (!preparation.preparationId && !preparation.result) {
        setErrorMessage('레퍼런스 템플릿 준비 식별자를 받지 못했습니다. 백엔드 계약을 확인해주세요.')
      }
      setDraft(storeReferenceTemplatePreparation(projectId, preparation))
    } catch {
      setErrorMessage('레퍼런스 템플릿 준비에 실패했습니다.')
      setDraft(patchStoredReferenceTemplateDraft(projectId, {
        status: 'failed',
      }))
    }
  }, [projectId])

  useEffect(() => {
    if (!draft?.preparationId || !isPendingStatus(draft.status)) return

    const intervalId = window.setInterval(() => {
      void getReferenceTemplatePreparation(projectId, draft.preparationId as string)
        .then((preparation) => {
          setDraft(storeReferenceTemplatePreparation(projectId, preparation))
          if (preparation.status === 'failed') {
            setErrorMessage('레퍼런스 템플릿 준비에 실패했습니다.')
          }
        })
        .catch(() => {
          setErrorMessage('레퍼런스 템플릿 준비 상태를 확인하지 못했습니다.')
        })
    }, 2500)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [draft?.preparationId, draft?.status, projectId])

  const addCustomSlotFromSelectedText = useCallback((selectedText: string) => {
    const text = selectedText.trim()
    if (!text) return

    const base = getStoredReferenceTemplateDraft(projectId)
    const existingCustomSlots = base?.customSlots ?? []
    const nextDraft = recordCustomSlotAddedToReferenceTemplateDraft(
      projectId,
      createCustomSlot(text, existingCustomSlots.length + 1)
    )
    clearStoredGenerationRequestId(projectId)
    setDraft(nextDraft)
  }, [projectId])

  const updateSlotValue = useCallback((slotId: string, value: string) => {
    const base = getStoredReferenceTemplateDraft(projectId)
    const slotValues = {
      ...(base?.slotValues ?? {}),
      [slotId]: value,
    }
    const nextDraft = patchStoredReferenceTemplateDraft(projectId, { slotValues })
    clearStoredGenerationRequestId(projectId)
    setDraft(nextDraft)
  }, [projectId])

  const removeSelectedTextFromFramework = useCallback((
    selectedText: string,
    options: { removeEmptyBlock?: boolean } = {}
  ) => {
    const nextDraft = removeTextFromReferenceTemplateDraft(projectId, selectedText, options)
    clearStoredGenerationRequestId(projectId)
    if (nextDraft) setDraft(nextDraft)
  }, [projectId])

  const undoLastEdit = useCallback(() => {
    const nextDraft = undoLastReferenceTemplateDraftEdit(projectId)
    clearStoredGenerationRequestId(projectId)
    if (nextDraft) setDraft(nextDraft)
  }, [projectId])

  const resetEdits = useCallback(() => {
    const nextDraft = resetReferenceTemplateDraftEdits(projectId)
    clearStoredGenerationRequestId(projectId)
    if (nextDraft) setDraft(nextDraft)
  }, [projectId])

  const updateSceneEditableScript = useCallback((sceneNumber: number, value: string) => {
    const nextDraft = updateReferenceTemplateSceneEditableScript(projectId, sceneNumber, value)
    clearStoredGenerationRequestId(projectId)
    if (nextDraft) setDraft(nextDraft)
  }, [projectId])

  const updateSceneEditableOverlayText = useCallback((sceneNumber: number, value: string[]) => {
    const nextDraft = updateReferenceTemplateSceneEditableOverlayText(projectId, sceneNumber, value)
    clearStoredGenerationRequestId(projectId)
    if (nextDraft) setDraft(nextDraft)
  }, [projectId])

  return useMemo(() => ({
    draft,
    errorMessage,
    isPreparing: draft?.selectedCreationMode === 'reference_template' && isPendingStatus(draft.status),
    canUndoReferenceTemplateEdit: (draft?.editHistory.length ?? 0) > 0,
    selectCreationMode,
    selectScriptSourceChoice,
    startPreparation,
    addCustomSlotFromSelectedText,
    removeSelectedTextFromFramework,
    undoLastEdit,
    resetEdits,
    updateSlotValue,
    updateSceneEditableScript,
    updateSceneEditableOverlayText,
  }), [
    addCustomSlotFromSelectedText,
    draft,
    errorMessage,
    removeSelectedTextFromFramework,
    resetEdits,
    selectCreationMode,
    selectScriptSourceChoice,
    startPreparation,
    undoLastEdit,
    updateSlotValue,
    updateSceneEditableScript,
    updateSceneEditableOverlayText,
  ])
}
