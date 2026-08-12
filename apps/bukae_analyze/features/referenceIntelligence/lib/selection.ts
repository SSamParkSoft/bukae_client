export function getSelectionLimit(plan: 'BETA' | 'PRO'): { min: number; max: number } {
  return plan === 'BETA' ? { min: 2, max: 2 } : { min: 2, max: 5 }
}

export function isValidCommonSelection(count: number, plan: 'BETA' | 'PRO'): boolean {
  const { min, max } = getSelectionLimit(plan)
  return count >= min && count <= max
}

export function toggleSelection(selectedIds: string[], id: string, plan: 'BETA' | 'PRO'): string[] {
  if (selectedIds.includes(id)) return selectedIds.filter((selectedId) => selectedId !== id)
  const { max } = getSelectionLimit(plan)
  if (selectedIds.length >= max) return selectedIds
  return [...selectedIds, id]
}
