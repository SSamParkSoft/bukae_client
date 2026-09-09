import type { HistoryItem } from '@/lib/types/domain/history'
import type { RetentionPlan } from '@/lib/types/domain/projectHistory'
import type { ReferenceIdeationSourceSelection } from '@/lib/types/domain/referenceIdeation'

export function toggleGallerySelection(selectedIds: string[], itemId: string): string[] {
  return selectedIds.includes(itemId)
    ? selectedIds.filter((id) => id !== itemId)
    : [...selectedIds, itemId]
}

export function isCommonSelectionEligible(
  items: HistoryItem[],
  selectedIds: string[],
  _plan: RetentionPlan
): boolean {
  const selected = items.filter((item) => selectedIds.includes(item.itemId))
  if (selected.length !== 2 || selected.length !== selectedIds.length) return false
  if (selected.some((item) => item.itemType !== 'REFERENCE')) return false
  if (selected.some((item) => item.status !== 'COMPLETED')) return false
  const references = selected
    .filter((item): item is Extract<HistoryItem, { itemType: 'REFERENCE' }> => item.itemType === 'REFERENCE')
  const sourceIds = references.map((item) => item.reference.sourceId)
  const referenceAnalysisIds = references.map((item) => item.reference.referenceAnalysisId)
  return new Set(sourceIds).size === sourceIds.length && new Set(referenceAnalysisIds).size === referenceAnalysisIds.length
}

export function mapReferenceIdeationSources(
  items: HistoryItem[],
  selectedIds: string[]
): ReferenceIdeationSourceSelection[] {
  const itemById = new Map(items.map((item) => [item.itemId, item]))
  return selectedIds.flatMap((itemId) => {
    const item = itemById.get(itemId)
    if (!item || item.itemType !== 'REFERENCE') return []
    return [{
      sourceId: item.reference.sourceId,
      referenceAnalysisId: item.reference.referenceAnalysisId,
    }]
  })
}

export function selectionCountLabel(count: number): string {
  return `${count}개 선택 중`
}
