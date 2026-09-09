// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HistoryPageResponseDto } from '@/lib/types/api/history'

const queryOptions: Array<Record<string, unknown>> = []
const fetchNextPage = vi.fn()
let historyData: HistoryPageResponseDto = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false }
let queryState = { isPending: false, isError: false, hasNextPage: false, isFetchingNextPage: false }

function item(index: number, status: 'COMPLETED' | 'FAILED' = 'COMPLETED', itemType: 'REFERENCE' | 'PROJECT' = 'REFERENCE', thumbnailUrl: string | null = null) {
  if (itemType === 'PROJECT') return { itemType: 'PROJECT' as const, itemId: `11111111-1111-4111-8111-${String(index).padStart(12, '0')}`, status: 'COMPLETED' as const, occurredAt: '2026-09-01T00:00:00.000Z', project: { projectId: `11111111-1111-4111-8111-${String(index).padStart(12, '0')}`, title: '프로젝트', benchmarkUrl: 'https://example.com', thumbnailUrl: null, mainText: '본문', durationSeconds: 1, generationRequestId: `22222222-2222-4222-8222-${String(index).padStart(12, '0')}`, generationStatus: 'COMPLETED' as const, platformType: 'YOUTUBE' as const, generationCompletedAt: '2026-09-01T00:00:00.000Z', retentionPlan: 'PRO' as const, expiresAt: null, remainingDays: null, retentionStatus: 'ACTIVE' as const, createdAt: '2026-09-01T00:00:00.000Z', updatedAt: '2026-09-01T00:00:00.000Z' }, reference: null }
  const id = `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`
  return { itemType: 'REFERENCE' as const, itemId: id, status, occurredAt: '2026-09-01T00:00:00.000Z', project: null, reference: { referenceAnalysisId: `44444444-4444-4444-8444-${String(index).padStart(12, '0')}`, sourceId: `55555555-5555-4555-8555-${String(index).padStart(12, '0')}`, title: `레퍼런스 ${index}`, platform: 'YOUTUBE' as const, platformVideoId: `video-${index}`, status, failure: status === 'FAILED' ? 'ANALYSIS_FAILED' as const : null, createdAt: '2026-09-01T00:00:00.000Z', updatedAt: '2026-09-01T00:00:00.000Z', categoryIds: [], thumbnailUrl } }
}

vi.mock('@tanstack/react-query', () => ({
  useInfiniteQuery: (options: Record<string, unknown>) => {
    queryOptions.push(options)
    const select = options.select as (data: { pages: HistoryPageResponseDto[]; pageParams: number[] }) => unknown
    return { data: select({ pages: [historyData], pageParams: [0] }), fetchNextPage, ...queryState }
  },
}))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: '99999999-9999-4999-8999-999999999999' } }) }))
vi.mock('@/features/referenceIntelligence/hooks/useReferenceIntelligence', () => ({ useReferenceCategories: () => ({ categories: [], isLoading: false, error: null }) }))
vi.mock('@/lib/services/history', () => ({ getHistory: vi.fn() }))

import { CommonAnalysisHistoryGallery } from './CommonAnalysisHistoryGallery'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); queryOptions.length = 0; fetchNextPage.mockReset(); historyData = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false }; queryState = { isPending: false, isError: false, hasNextPage: false, isFetchingNextPage: false } })

describe('CommonAnalysisHistoryGallery', () => {
  it('renders completed Reference lazy embed cards only and toggles History itemIds', () => {
    historyData = { ...historyData, items: [item(1, 'COMPLETED', 'REFERENCE', 'https://example.com/one.jpg'), item(2, 'FAILED'), item(3, 'COMPLETED', 'PROJECT')] }
    const onSelectionChange = vi.fn()
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange }))

    expect(screen.getByText('레퍼런스 1')).toBeTruthy()
    expect(screen.queryByText('레퍼런스 2')).toBeNull()
    expect(screen.queryByText('프로젝트')).toBeNull()
    const preview = screen.getByTitle('YouTube Shorts 미리보기') as HTMLIFrameElement
    expect(preview.getAttribute('src')).toBeNull()
    expect(preview.className).toContain('pointer-events-none')
    expect(preview.tabIndex).toBe(-1)
    expect(screen.getByText('레퍼런스 1').closest('article')?.className).toContain('border-white/10')
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(document.querySelector('.grid')?.className).toContain('xl:grid-cols-4')
    expect(screen.queryByText('비교할 레퍼런스 선택')).toBeNull()
    expect(screen.queryByText('완료된 레퍼런스 분석을 2~5개 선택하세요.')).toBeNull()
    expect(screen.getByLabelText('플랫폼')).toBeTruthy()
    expect(screen.getByLabelText('카테고리')).toBeTruthy()
    expect(screen.getByRole('button', { name: '분석 기록 정렬' })).toBeTruthy()
    const filters = screen.getByLabelText('레퍼런스 기록 필터')
    const root = filters.parentElement
    const scrollRegion = document.querySelector('.grid')?.parentElement
    expect(root?.className).toContain('min-h-0')
    expect(root?.className).toContain('flex-1')
    expect(root?.className).toContain('flex')
    expect(root?.className).toContain('flex-col')
    expect(root?.className).not.toContain('overflow-y-auto')
    expect(scrollRegion?.className).toContain('min-h-0')
    expect(scrollRegion?.className).toContain('flex-1')
    expect(scrollRegion?.className).toContain('overflow-y-auto')

    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 1 선택' }))
    expect(onSelectionChange).toHaveBeenCalledWith(
      [historyData.items[0]!.itemId],
      false,
      [{ sourceId: '55555555-5555-4555-8555-000000000001', referenceAnalysisId: '44444444-4444-4444-8444-000000000001' }],
    )
  })

  it('hides an empty title row while retaining platform information and filters', () => {
    const untitled = item(1) as Extract<HistoryPageResponseDto['items'][number], { itemType: 'REFERENCE' }>
    untitled.reference.title = ''
    historyData = { ...historyData, items: [untitled] }
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))

    expect(screen.queryByText('레퍼런스 1')).toBeNull()
    expect(screen.getAllByText('YouTube Shorts').at(-1)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('플랫폼'), { target: { value: 'INSTAGRAM' } })
    expect(queryOptions.at(-1)?.queryKey).toEqual(['project-history', '99999999-9999-4999-8999-999999999999', 'INSTAGRAM', null, 'NEWEST'])
  })

  it('loads the next History page from the gallery sentinel', () => {
    let callback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null
    vi.stubGlobal('IntersectionObserver', class {
      constructor(nextCallback: (entries: Array<{ isIntersecting: boolean }>) => void) { callback = nextCallback }
      observe() {}
      disconnect() {}
    })
    historyData = { ...historyData, items: [item(1)] }
    queryState = { ...queryState, hasNextPage: true }
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))

    const observedCallback = callback as unknown as (entries: Array<{ isIntersecting: boolean }>) => void
    observedCallback([{ isIntersecting: true }])
    expect(fetchNextPage).toHaveBeenCalledTimes(1)
    expect(document.querySelector('.min-h-8')?.parentElement?.className).toContain('overflow-y-auto')
  })
})
