import type { PlanningSetupAnswers } from '@/lib/types/domain'

export interface PlanningSetupFormLoadResult {
  answers: PlanningSetupAnswers
  shouldPersistInitialAnswers: boolean
}

export function resolvePlanningSetupFormLoad(
  storedAnswers: PlanningSetupAnswers | null,
  fallbackAnswers: PlanningSetupAnswers
): PlanningSetupFormLoadResult {
  return {
    answers: storedAnswers ?? fallbackAnswers,
    shouldPersistInitialAnswers: !storedAnswers,
  }
}

export function applyPlanningSetupAnswerPatch(
  answers: PlanningSetupAnswers,
  patch: Partial<PlanningSetupAnswers>
): PlanningSetupAnswers {
  return {
    ...answers,
    ...patch,
  }
}
