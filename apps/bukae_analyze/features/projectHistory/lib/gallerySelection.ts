import type { HistoryItem } from '@/lib/types/domain/history'
import type { RetentionPlan } from '@/lib/types/domain/projectHistory'

export function toggleGallerySelection(selectedIds: string[], itemId: string): string[] {
  return selectedIds.includes(itemId)
    ? selectedIds.filter((id) => id !== itemId)
    : [...selectedIds, itemId]
}

export function selectAllGalleryItems(items: HistoryItem[]): string[] {
  return items.filter((item) => item.status === 'COMPLETED').map((item) => item.itemId)
}

export function isCommonSelectionEligible(
  items: HistoryItem[],
  selectedIds: string[],
  plan: RetentionPlan
): boolean {
  const selected = items.filter((item) => selectedIds.includes(item.itemId))
  if (selected.length < 2 || selected.length > 5) return false
  if (selected.some((item) => item.status !== 'COMPLETED')) return false
  if (plan === 'BETA') return selected.length === 2
  return selected.length >= 2 && selected.length <= 5
}

export function selectionCountLabel(count: number): string {
  return `${count}개 선택 중`
}
