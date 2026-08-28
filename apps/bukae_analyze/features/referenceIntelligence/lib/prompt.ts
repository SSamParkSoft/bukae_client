import type { ReferenceAnalysisResultView } from './referenceViewTypes'

export type ReferencePromptProjection = {
  integratedInterpretations: string[]
}

/**
 * V3 has no generated prompt artifact. The only copyable prompt content is the
 * framework interpretation that is already displayed to the user.
 */
export function createReferencePromptProjection(result: ReferenceAnalysisResultView): ReferencePromptProjection {
  return {
    integratedInterpretations: result.frameworkStages.map((stage) => stage.integratedInterpretation),
  }
}

export function buildInteractiveReferencePrompt(projection: ReferencePromptProjection): string {
  return projection.integratedInterpretations.join('\n\n')
}

export async function copyPromptText(promptText: string | null): Promise<boolean> {
  if (!promptText || typeof navigator === 'undefined' || !navigator.clipboard) return false
  await navigator.clipboard.writeText(promptText)
  return true
}
