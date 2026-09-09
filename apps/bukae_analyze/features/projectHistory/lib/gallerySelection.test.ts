import { describe, expect, it } from 'vitest'
import { isCommonSelectionEligible, mapReferenceIdeationSources, toggleGallerySelection } from './gallerySelection'
import type { HistoryReferenceItem } from '@/lib/types/domain/history'

const item = (id: string, status: HistoryReferenceItem['status'] = 'COMPLETED'): HistoryReferenceItem => ({
  itemType: 'REFERENCE',
  itemId: id,
  status,
  occurredAt: '2026-08-01T00:00:00.000Z',
  reference: {
    referenceAnalysisId: id,
    sourceId: id,
    title: id,
    memo: null,
    sourceUrl: null,
    platform: 'YOUTUBE',
    platformVideoId: id,
    status,
    failure: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    categoryIds: [],
    thumbnailUrl: null,
  },
  href: `/reference?referenceAnalysisId=${id}`,
})

describe('gallerySelection', () => {
  it('toggles without duplicate ids', () => {
    const items = [
      item('11111111-1111-4111-8111-111111111111'),
      item('22222222-2222-4222-8222-222222222222', 'ANALYZING'),
      item('33333333-3333-4333-8333-333333333333'),
      item('44444444-4444-4444-8444-444444444444', 'FAILED'),
    ]
    expect(toggleGallerySelection([], items[0].itemId)).toEqual([items[0].itemId])
    expect(toggleGallerySelection([items[0].itemId], items[0].itemId)).toEqual([])
  })

  it('requires exactly two completed references with distinct source ids', () => {
    const items = [1, 2, 3, 4, 5].map((index) => item(`00000000-0000-4000-8000-${String(index).padStart(12, '0')}`))
    expect(isCommonSelectionEligible(items, items.slice(0, 2).map(({ itemId }) => itemId), 'BETA')).toBe(true)
    expect(isCommonSelectionEligible(items, items.slice(0, 3).map(({ itemId }) => itemId), 'PRO')).toBe(false)
    expect(isCommonSelectionEligible(items, items.slice(0, 1).map(({ itemId }) => itemId), 'PRO')).toBe(false)
    expect(mapReferenceIdeationSources(items, [items[1]!.itemId, items[0]!.itemId])).toEqual([
      { sourceId: items[1]!.reference.sourceId, referenceAnalysisId: items[1]!.reference.referenceAnalysisId },
      { sourceId: items[0]!.reference.sourceId, referenceAnalysisId: items[0]!.reference.referenceAnalysisId },
    ])
  })
})
