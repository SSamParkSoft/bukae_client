'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getReferenceTemplatePreparation,
  startReferenceTemplatePreparation,
} from '@/lib/services/referenceTemplatePreparations'
import {
  getStoredReferenceTemplateDraft,
  patchStoredReferenceTemplateDraft,
  storeReferenceTemplatePreparation,
  type ReferenceTemplateDraft,
} from '@/lib/storage/referenceTemplateStorage'
import type { CreationMode, ReferenceTemplateSlot } from '@/lib/types/domain'

function createCustomSlot(selectedText: string): ReferenceTemplateSlot {
  const now = Date.now()

  return {
    slotId: `custom-${now}`,
    label: '사용자 지정',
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
      const preparation = await startReferenceTemplatePreparation(projectId)
      if (!preparation.preparationId && !preparation.result) {
        setErrorMessage('레퍼런스 템플릿 준비 식별자를 받지 못했습니다. 백엔드 계약을 확인해주세요.')
      }
      setDraft(storeReferenceTemplatePreparation(projectId, preparation))
    } catch {
      setErrorMessage('레퍼런스 템플릿 준비 API를 아직 사용할 수 없습니다. 백엔드 연결 후 다시 시도해주세요.')
      setDraft(patchStoredReferenceTemplateDraft(projectId, {
        status: 'failed',
      }))
    }
  }, [projectId])

  const retryPreparation = useCallback(async () => {
    patchStoredReferenceTemplateDraft(projectId, {
      preparationId: null,
      status: 'pending',
      result: null,
      aiSlots: [],
    })
    setDraft(getStoredReferenceTemplateDraft(projectId))

    try {
      const preparation = await startReferenceTemplatePreparation(projectId)
      if (!preparation.preparationId && !preparation.result) {
        setErrorMessage('레퍼런스 템플릿 준비 식별자를 받지 못했습니다. 백엔드 계약을 확인해주세요.')
      } else {
        setErrorMessage(null)
      }
      setDraft(storeReferenceTemplatePreparation(projectId, preparation))
    } catch {
      setErrorMessage('레퍼런스 템플릿 준비 API를 아직 사용할 수 없습니다. 백엔드 연결 후 다시 시도해주세요.')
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
            setErrorMessage('레퍼런스 템플릿 준비가 실패했습니다. 다시 시도해주세요.')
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

    setDraft((current) => {
      const base = current ?? getStoredReferenceTemplateDraft(projectId)
      const customSlots = [...(base?.customSlots ?? []), createCustomSlot(text)]
      return patchStoredReferenceTemplateDraft(projectId, { customSlots })
    })
  }, [projectId])

  const updateSlotValue = useCallback((slotId: string, value: string) => {
    setDraft((current) => {
      const base = current ?? getStoredReferenceTemplateDraft(projectId)
      const slotValues = {
        ...(base?.slotValues ?? {}),
        [slotId]: value,
      }
      return patchStoredReferenceTemplateDraft(projectId, { slotValues })
    })
  }, [projectId])

  return useMemo(() => ({
    draft,
    errorMessage,
    isPreparing: draft?.selectedCreationMode === 'reference_template' && isPendingStatus(draft.status),
    selectCreationMode,
    startPreparation,
    retryPreparation,
    addCustomSlotFromSelectedText,
    updateSlotValue,
  }), [
    addCustomSlotFromSelectedText,
    draft,
    errorMessage,
    retryPreparation,
    selectCreationMode,
    startPreparation,
    updateSlotValue,
  ])
}
