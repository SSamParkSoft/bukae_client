import type { PromptPhase } from '@/lib/types/domain/referenceIntelligence'

export const PROMPT_PHASE_LABELS: Record<PromptPhase, string> = {
  PHASE_1: '제작 목표',
  PHASE_2: '레퍼런스 방향',
  PHASE_3: '새 프레임워크',
  PHASE_4: '검토와 보완',
  PHASE_5: '다음 제작 과제',
}

export async function copyPromptText(promptText: string | null): Promise<boolean> {
  if (!promptText || typeof navigator === 'undefined' || !navigator.clipboard) return false
  await navigator.clipboard.writeText(promptText)
  return true
}
