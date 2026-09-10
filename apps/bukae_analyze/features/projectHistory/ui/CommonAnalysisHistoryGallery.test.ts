// @vitest-environment jsdom

import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HistoryPageResponseDto } from '@/lib/types/api/history'

const queryOptions: Array<Record<string, unknown>> = []
const fetchNextPage = vi.fn()
let historyData: HistoryPageResponseDto = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false }
let queryState = { isPending: false, isError: false, hasNextPage: false, isFetchingNextPage: false }
type ObserverEntry = { isIntersecting: boolean }
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = []
  readonly observed: Element[] = []
  readonly root: Element | null
  readonly rootMargin: string
  private readonly callback: (entries: ObserverEntry[]) => void

  constructor(callback: (entries: ObserverEntry[]) => void, options?: { root?: Element | null; rootMargin?: string }) {
    this.callback = callback
    this.root = options?.root ?? null
    this.rootMargin = options?.rootMargin ?? ''
    MockIntersectionObserver.instances.push(this)
  }

  observe(element: Element) { this.observed.push(element) }
  disconnect() {}
  trigger(isIntersecting: boolean) { this.callback([{ isIntersecting }]) }
}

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

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); MockIntersectionObserver.instances = []; queryOptions.length = 0; fetchNextPage.mockReset(); historyData = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, hasNext: false, hasPrevious: false }; queryState = { isPending: false, isError: false, hasNextPage: false, isFetchingNextPage: false } })

describe('CommonAnalysisHistoryGallery', () => {
  it('renders completed Reference embed cards only and toggles History itemIds', () => {
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    historyData = { ...historyData, items: [item(1, 'COMPLETED', 'REFERENCE', 'https://example.com/one.jpg'), item(2, 'FAILED'), item(3, 'COMPLETED', 'PROJECT')] }
    const onSelectionChange = vi.fn()
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange }))

    expect(screen.getByText('레퍼런스 1')).toBeTruthy()
    expect(screen.queryByText('레퍼런스 2')).toBeNull()
    expect(screen.queryByText('프로젝트')).toBeNull()
    expect(screen.queryByTitle('YouTube Shorts 미리보기')).toBeNull()
    expect(document.querySelector('[data-embed-skeleton]')).toBeTruthy()
    expect(document.querySelector('[data-embed-skeleton]')?.className).not.toContain('animate-pulse')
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
    expect(scrollRegion?.getAttribute('data-embed-scroll-root')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 1 선택' }))
    expect(onSelectionChange).toHaveBeenCalledWith(
      [historyData.items[0]!.itemId],
      false,
      [{ sourceId: '55555555-5555-4555-8555-000000000001', referenceAnalysisId: '44444444-4444-4444-8444-000000000001' }],
    )
  })

  it('shows an animated iframe skeleton while loading and falls back after a failed embed', () => {
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    vi.useFakeTimers()
    historyData = { ...historyData, items: [item(1)] }
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))
    const embedObserver = MockIntersectionObserver.instances.find((observer) => observer.observed.some((element) => element.getAttribute('aria-hidden') === 'true'))
    expect(embedObserver?.root).toBe(document.querySelector('[data-embed-scroll-root]'))

    act(() => embedObserver?.trigger(true))

    expect(document.querySelector('[data-embed-skeleton]')?.className).toContain('animate-pulse')
    expect(screen.getByTitle('YouTube Shorts 미리보기')).toBeTruthy()

    fireEvent.load(screen.getByTitle('YouTube Shorts 미리보기'))
    expect(screen.getByTitle('YouTube Shorts 미리보기')).toBeTruthy()
    expect(document.querySelector('[data-embed-skeleton]')).toBeNull()

    act(() => embedObserver?.trigger(false))
    expect(screen.queryByTitle('YouTube Shorts 미리보기')).toBeNull()
    act(() => embedObserver?.trigger(true))
    expect(screen.getByTitle('YouTube Shorts 미리보기')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(15000) })
    expect(screen.getByText('미리보기를 불러오지 못했습니다.')).toBeTruthy()
    expect(screen.queryByTitle('YouTube Shorts 미리보기')).toBeNull()
  })

  it('retains loaded desktop previews around the modal scroll area without restoring the skeleton', () => {
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 1024px) and (hover: hover) and (pointer: fine)', media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    historyData = { ...historyData, items: [item(1)] }
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))
    const nearObserver = MockIntersectionObserver.instances.find((observer) => observer.rootMargin === '200px 0px')!
    const retentionObserver = MockIntersectionObserver.instances.find((observer) => observer.rootMargin !== '200px 0px')!
    expect(retentionObserver.root).toBe(document.querySelector('[data-embed-scroll-root]'))

    act(() => nearObserver.trigger(true))
    const player = screen.getByTitle('YouTube Shorts 미리보기')
    fireEvent.load(player)
    act(() => nearObserver.trigger(false))
    expect(screen.getByTitle('YouTube Shorts 미리보기')).toBe(player)
    expect(document.querySelector('[data-embed-skeleton]')).toBeNull()
    act(() => nearObserver.trigger(true))
    expect(screen.getByTitle('YouTube Shorts 미리보기')).toBe(player)

    act(() => nearObserver.trigger(false))
    act(() => retentionObserver.trigger(false))
    expect(screen.queryByTitle('YouTube Shorts 미리보기')).toBeNull()
  })

  it('renders one accessible loading status with four noninteractive initial skeleton cards', () => {
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    queryState = { ...queryState, isPending: true }
    render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))

    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status', { name: '완료된 레퍼런스 분석을 불러오는 중' })).toBeTruthy()
    expect(document.querySelectorAll('[data-history-skeleton]')).toHaveLength(4)
    expect(screen.getByRole('status').querySelector('button')).toBeNull()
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
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
    historyData = { ...historyData, items: [item(1)] }
    queryState = { ...queryState, hasNextPage: true }
    const rendered = render(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))

    const sentinel = document.querySelector('.min-h-8')
    const sentinelObserver = MockIntersectionObserver.instances.find((observer) => observer.observed.includes(sentinel!))
    act(() => sentinelObserver?.trigger(true))
    expect(fetchNextPage).toHaveBeenCalledTimes(1)

    queryState = { ...queryState, isFetchingNextPage: true }
    rendered.rerender(createElement(CommonAnalysisHistoryGallery, { selectedIds: [], onSelectionChange: vi.fn() }))
    expect(document.querySelector('.min-h-8')?.parentElement?.className).toContain('overflow-y-auto')
    expect(document.querySelector('.min-h-8 [data-history-skeleton]')).toBeTruthy()
  })
})
