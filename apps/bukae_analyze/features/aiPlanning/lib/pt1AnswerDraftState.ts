import type { Pt1AnswerDraftCache } from '@/store/useAnalyzeWorkflowStore'

export interface Pt1AnswerDraftValues {
  selectedAnswers: Record<string, string>
  customAnswers: Record<string, string>
  fieldAnswers: Record<string, Record<string, string>>
}

export interface LocalPt1AnswerDraftState extends Pt1AnswerDraftValues {
  cacheKey: string | null
}

export function createLocalPt1AnswerDraftState(
  cacheKey: string | null,
  cachedDraft: Pt1AnswerDraftValues | null
): LocalPt1AnswerDraftState {
  return {
    cacheKey,
    selectedAnswers: cachedDraft?.selectedAnswers ?? {},
    customAnswers: cachedDraft?.customAnswers ?? {},
    fieldAnswers: cachedDraft?.fieldAnswers ?? {},
  }
}

export function hasPt1AnswerDraftValues(draft: Pt1AnswerDraftValues): boolean {
  return (
    Object.keys(draft.selectedAnswers).length > 0 ||
    Object.keys(draft.customAnswers).length > 0 ||
    Object.keys(draft.fieldAnswers).length > 0
  )
}

export function resolveCurrentPt1AnswerDraft(params: {
  localDraft: LocalPt1AnswerDraftState
  cacheKey: string | null
  cachedDraft: Pt1AnswerDraftValues | null
  initialDraft: Pt1AnswerDraftCache | null
}): LocalPt1AnswerDraftState {
  const {
    localDraft,
    cacheKey,
    cachedDraft,
    initialDraft,
  } = params

  if (localDraft.cacheKey !== cacheKey) {
    return createLocalPt1AnswerDraftState(cacheKey, cachedDraft)
  }

  if (!hasPt1AnswerDraftValues(localDraft) && initialDraft) {
    return createLocalPt1AnswerDraftState(cacheKey, initialDraft)
  }

  return localDraft
}

export function selectPt1Answer(
  draft: LocalPt1AnswerDraftState,
  questionId: string,
  value: string
): LocalPt1AnswerDraftState {
  return {
    ...draft,
    selectedAnswers: { ...draft.selectedAnswers, [questionId]: value },
    customAnswers: value !== 'custom'
      ? { ...draft.customAnswers, [questionId]: '' }
      : draft.customAnswers,
  }
}

export function changePt1CustomAnswer(
  draft: LocalPt1AnswerDraftState,
  questionId: string,
  value: string
): LocalPt1AnswerDraftState {
  return {
    ...draft,
    selectedAnswers: { ...draft.selectedAnswers, [questionId]: 'custom' },
    customAnswers: { ...draft.customAnswers, [questionId]: value },
  }
}

export function changePt1FieldAnswer(
  draft: LocalPt1AnswerDraftState,
  questionId: string,
  fieldKey: string,
  value: string
): LocalPt1AnswerDraftState {
  return {
    ...draft,
    fieldAnswers: {
      ...draft.fieldAnswers,
      [questionId]: {
        ...(draft.fieldAnswers[questionId] ?? {}),
        [fieldKey]: value,
      },
    },
  }
}
