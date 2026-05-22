'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAnalyzeWorkflowStore, type Pt1AnswerDraftCache } from '@/store/useAnalyzeWorkflowStore'
import {
  changePt1CustomAnswer,
  changePt1FieldAnswer,
  createLocalPt1AnswerDraftState,
  resolveCurrentPt1AnswerDraft,
  selectPt1Answer,
  type LocalPt1AnswerDraftState,
} from '@/features/aiPlanning/lib/pt1AnswerDraftState'

export interface Pt1AnswerDraftState {
  selectedAnswers: Record<string, string>
  customAnswers: Record<string, string>
  fieldAnswers: Record<string, Record<string, string>>
  selectAnswer: (questionId: string, value: string) => void
  changeCustomAnswer: (questionId: string, value: string) => void
  changeFieldAnswer: (questionId: string, fieldKey: string, value: string) => void
}

export function usePt1AnswerDrafts(
  cacheKey: string | null = null,
  initialDraft: Pt1AnswerDraftCache | null = null
): Pt1AnswerDraftState {
  const getCachedPt1AnswerDraft = useAnalyzeWorkflowStore((state) => state.getCachedPt1AnswerDraft)
  const cachePt1AnswerDraft = useAnalyzeWorkflowStore((state) => state.cachePt1AnswerDraft)
  const cachedDraft = cacheKey ? getCachedPt1AnswerDraft(cacheKey) ?? initialDraft : initialDraft
  const [localDraft, setLocalDraft] = useState<LocalPt1AnswerDraftState>(() => (
    createLocalPt1AnswerDraftState(cacheKey, cachedDraft)
  ))
  const currentDraft = resolveCurrentPt1AnswerDraft({
    localDraft,
    cacheKey,
    cachedDraft,
    initialDraft,
  })

  const updateCurrentDraft = useCallback((
    updater: (draft: LocalPt1AnswerDraftState) => LocalPt1AnswerDraftState
  ) => {
    setLocalDraft((prev) => {
      const baseDraft = resolveCurrentPt1AnswerDraft({
        localDraft: prev,
        cacheKey,
        cachedDraft: cacheKey ? getCachedPt1AnswerDraft(cacheKey) ?? initialDraft : initialDraft,
        initialDraft,
      })

      return updater(baseDraft)
    })
  }, [cacheKey, getCachedPt1AnswerDraft, initialDraft])

  const selectAnswer = useCallback((questionId: string, value: string) => {
    updateCurrentDraft((prev) => selectPt1Answer(prev, questionId, value))
  }, [updateCurrentDraft])

  const changeCustomAnswer = useCallback((questionId: string, value: string) => {
    updateCurrentDraft((prev) => changePt1CustomAnswer(prev, questionId, value))
  }, [updateCurrentDraft])

  const changeFieldAnswer = useCallback((
    questionId: string,
    fieldKey: string,
    value: string
  ) => {
    updateCurrentDraft((prev) => changePt1FieldAnswer(prev, questionId, fieldKey, value))
  }, [updateCurrentDraft])

  useEffect(() => {
    if (!cacheKey) return

    cachePt1AnswerDraft(cacheKey, {
      selectedAnswers: currentDraft.selectedAnswers,
      customAnswers: currentDraft.customAnswers,
      fieldAnswers: currentDraft.fieldAnswers,
    })
  }, [
    cacheKey,
    cachePt1AnswerDraft,
    currentDraft.customAnswers,
    currentDraft.fieldAnswers,
    currentDraft.selectedAnswers,
  ])

  return {
    selectedAnswers: currentDraft.selectedAnswers,
    customAnswers: currentDraft.customAnswers,
    fieldAnswers: currentDraft.fieldAnswers,
    selectAnswer,
    changeCustomAnswer,
    changeFieldAnswer,
  }
}
