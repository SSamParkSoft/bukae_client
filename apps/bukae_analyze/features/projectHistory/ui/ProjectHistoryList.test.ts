// @vitest-environment jsdom

import { createElement, type MouseEventHandler, type ReactNode } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HistoryPageResponseDto } from '@/lib/types/api/history'
import { HistoryItemSchema } from '@/lib/types/api/history'
import completedHistorySelectedReferences from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references.json'
import completedHistorySelectedReferencesNull from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references-null.json'
import { ServiceResponseError } from '@/lib/services/apiError'

const authState = { user: { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' } as { id: string; email: string } | null }
const queryKeys: unknown[][] = []
const queryOptions: Array<Record<string, unknown>> = []
const router = { push: vi.fn(), replace: vi.fn() }
const prefetchQuery = vi.fn()
const invalidateQueries = vi.fn()
const { createReferenceIdeation, refreshProjectHistoryAfterCreate, updateHistoryItem, updateHistoryItems } = vi.hoisted(() => ({ createReferenceIdeation: vi.fn(), refreshProjectHistoryAfterCreate: vi.fn(), updateHistoryItem: vi.fn(), updateHistoryItems: vi.fn() }))
const fetchNextPage = vi.fn()
const intersectionCallbacks: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = []
const intersectionOptions: Array<IntersectionObserverInit | undefined> = []
const originalMatchMedia = window.matchMedia
let currentSearchParams = new URLSearchParams()
let historyIsPending = false
let historyIsError = false
let historyIsFetching = false
let categoryData = [{ categoryId: '55555555-5555-4555-8555-555555555555', name: '제품 소개' }]
let historyData: HistoryPageResponseDto = {
  items: [],
  page: 0,
  size: 5,
  totalElements: 0,
  totalPages: 0,
  hasPrevious: false,
  hasNext: false,
}

const projectId = '11111111-1111-4111-8111-111111111111'
const generationRequestId = '22222222-2222-4222-8222-222222222222'

function referenceId(index: number): string {
  return `33333333-3333-4333-8333-${String(index).padStart(12, '0')}`
}

function cardLink(title: string): HTMLAnchorElement {
  const link = screen.getByText(title).closest('a')
  if (!(link instanceof HTMLAnchorElement)) throw new Error(`${title} 카드 링크를 찾을 수 없습니다.`)
  return link
}

const project = {
  projectId,
  title: '완료 프로젝트',
  benchmarkUrl: 'https://youtube.com/shorts/project-1',
  thumbnailUrl: null,
  mainText: '완료 프로젝트 본문',
  durationSeconds: 67,
  generationRequestId,
  generationStatus: 'COMPLETED',
  platformType: 'YOUTUBE' as const,
  generationCompletedAt: '2026-07-26T12:00:00.000Z',
  retentionPlan: 'PRO' as const,
  expiresAt: '2026-08-02T12:00:00.000Z',
  remainingDays: 7,
  retentionStatus: 'ACTIVE' as const,
  createdAt: '2026-07-26T11:00:00.000Z',
  updatedAt: '2026-07-26T12:00:00.000Z',
}

const referenceStatuses = ['QUEUED', 'METADATA_PENDING', 'ANALYZING', 'PERSISTING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const

function createReferenceItem(status: typeof referenceStatuses[number], index: number) {
  const id = referenceId(index)
  return {
    itemType: 'REFERENCE' as const,
    itemId: id,
    status,
    occurredAt: `2026-08-01T01:0${index}:00.000Z`,
    project: null,
    reference: {
      referenceAnalysisId: id,
      sourceId: `44444444-4444-4444-8444-${String(index).padStart(12, '0')}`,
      title: `레퍼런스 ${index}`,
      platform: 'YOUTUBE' as const,
      platformVideoId: `video-${index}`,
      status,
      failure: status === 'FAILED' ? 'ANALYSIS_FAILED' as const : status === 'EXPIRED' ? 'EXPIRED' as const : null,
      createdAt: `2026-08-01T01:0${index}:00.000Z`,
      updatedAt: `2026-08-01T01:0${index}:30.000Z`,
      categoryIds: [],
    },
  }
}

function createPendingIdeationItem(status: 'QUEUED' | 'ANALYZING' | 'PERSISTING') {
  const itemId = '77777777-7777-4777-8777-777777777777'
  const sourceIds = ['88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999']
  const referenceAnalysisIds = [referenceId(1), referenceId(2)]
  return {
    itemType: 'COMMON' as const,
    itemId,
    status,
    occurredAt: '2026-08-01T03:00:00.000Z',
    project: null,
    reference: null,
    common: {
      commonAnalysisId: itemId,
      contractVersion: 'reference-ideation.v1' as const,
      status,
      sourceIds,
      referenceAnalysisIds,
      title: '처리 중인 기획 인사이트',
      categoryIds: [],
      platforms: ['YOUTUBE' as const, 'INSTAGRAM' as const],
      failure: null,
      createdAt: '2026-08-01T03:00:00.000Z',
      updatedAt: '2026-08-01T03:00:00.000Z',
      thumbnailMosaic: sourceIds.map((sourceId, index) => ({ sourceId, platform: index === 0 ? 'YOUTUBE' as const : 'INSTAGRAM' as const, thumbnailUrl: `https://cdn.example.com/pending-${index}.jpg` })),
      selectedReferences: sourceIds.map((sourceId, index) => ({ sourceId, referenceAnalysisId: referenceAnalysisIds[index]!, platform: index === 0 ? 'YOUTUBE' as const : 'INSTAGRAM' as const, platformVideoId: `video-${index}`, sourceUrl: `https://example.com/video-${index}` })),
    },
  }
}

vi.mock('next/link', () => ({
  default: ({ children, href, onClick, className }: { children: ReactNode; href: string; onClick?: MouseEventHandler<HTMLAnchorElement>; className?: string }) => createElement('a', { href, onClick, className }, children),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => currentSearchParams,
}))
vi.mock('@tanstack/react-query', () => ({
  useInfiniteQuery: (options: Record<string, unknown>) => {
    const queryKey = options.queryKey as unknown[]
    const select = options.select as ((data: { pages: HistoryPageResponseDto[]; pageParams: number[] }) => unknown) | undefined
    queryKeys.push(queryKey)
    queryOptions.push(options)
    const rawData = { pages: [historyData], pageParams: [0] }
    return {
      data: select ? select(rawData) : rawData,
      isPending: historyIsPending,
      isError: historyIsError,
      isFetching: historyIsFetching,
      hasNextPage: historyData.hasNext,
      isFetchingNextPage: false,
      fetchNextPage,
    }
  },
  useQueryClient: () => ({ prefetchQuery, invalidateQueries }),
}))
vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: (selector: (state: typeof authState) => unknown) => selector(authState),
}))
vi.mock('@/features/referenceIntelligence/hooks/useReferenceIntelligence', () => ({
  useReferenceCategories: () => ({ categories: categoryData, isLoading: false, error: null }),
}))
vi.mock('@/lib/services/history', () => ({
  getHistory: vi.fn(),
  updateHistoryItem,
  updateHistoryItems,
}))
vi.mock('@/lib/services/referenceIdeation', () => ({ createReferenceIdeation }))
vi.mock('@/lib/services/historyQuery', () => ({
  PROJECT_HISTORY_PAGE_SIZE: 20,
  projectHistoryQueryKey: (userId: string | null, filters: { itemType?: string | null; platform?: string | null; categoryId?: string | null; sort?: string } = {}) => ['project-history', userId, filters.itemType ?? null, filters.platform ?? null, filters.categoryId ?? null, filters.sort ?? 'NEWEST'],
  refreshProjectHistoryAfterCreate,
}))

class MockIntersectionObserver {
  constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void, options?: IntersectionObserverInit) {
    intersectionCallbacks.push(callback)
    intersectionOptions.push(options)
  }

  observe() {}
  disconnect() {}
}

vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)

import { ProjectHistoryList } from './ProjectHistoryList'

afterEach(() => {
  cleanup()
  queryKeys.length = 0
  queryOptions.length = 0
  currentSearchParams = new URLSearchParams()
  historyIsPending = false
  historyIsError = false
  historyIsFetching = false
  historyData = {
    items: [],
    page: 0,
    size: 5,
    totalElements: 0,
    totalPages: 0,
    hasPrevious: false,
    hasNext: false,
  }
  router.push.mockReset()
  router.replace.mockReset()
  prefetchQuery.mockReset()
  invalidateQueries.mockReset()
  createReferenceIdeation.mockReset()
  refreshProjectHistoryAfterCreate.mockReset()
  updateHistoryItem.mockReset()
  updateHistoryItems.mockReset()
  fetchNextPage.mockReset()
  intersectionCallbacks.length = 0
  intersectionOptions.length = 0
  window.matchMedia = originalMatchMedia
  categoryData = [{ categoryId: '55555555-5555-4555-8555-555555555555', name: '제품 소개' }]
  authState.user = { id: '99999999-9999-4999-8999-999999999992', email: 'first@example.com' }
})

describe('ProjectHistoryList', () => {
  it.each([
    ['SOURCE_AGE_RESTRICTED', '연령 제한이 없는 공개 영상 링크를 사용해 주세요.'],
    ['SOURCE_ACCESS_RESTRICTED', '비공개이거나 접근이 제한된 영상이에요. 공개된 다른 영상 링크를 사용해 주세요.'],
  ] as const)('renders %s in failed history cards', (code, message) => {
    const item = createReferenceItem('FAILED', 1)
    historyData = { ...historyData, items: [HistoryItemSchema.parse({ ...item, reference: { ...item.reference, failure: code } })] }
    render(createElement(ProjectHistoryList))
    expect(screen.getByText(message)).toBeTruthy()
  })

  it('waits for the first-page refresh before automatically fetching the next page', () => {
    historyData = { ...historyData, items: [createReferenceItem('COMPLETED', 1)], hasNext: true }
    historyIsFetching = true
    const view = render(createElement(ProjectHistoryList))

    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    expect(fetchNextPage).not.toHaveBeenCalled()

    historyIsFetching = false
    view.rerender(createElement(ProjectHistoryList))
    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    expect(fetchNextPage).toHaveBeenCalledTimes(1)
    expect(fetchNextPage).toHaveBeenCalledWith({ cancelRefetch: false })
  })

  it('centers initial loading in the shell viewport while keeping filters outside the state', () => {
    historyIsPending = true
    render(createElement(ProjectHistoryList))

    const state = screen.getByText('분석 기록을 불러오는 중입니다').closest('[data-page-state]')
    expect(state).not.toBeNull()
    expect(state?.contains(screen.getByRole('button', { name: '카테고리' }))).toBe(false)
    expect(state?.parentElement?.className).not.toContain('relative')
    expect(screen.getByText('잠시만 기다려 주세요.')).toBeTruthy()
  })

  it('centers the initial error panel while preserving filter controls', () => {
    historyIsError = true
    render(createElement(ProjectHistoryList))

    const state = screen.getByRole('alert').closest('[data-page-state]')
    expect(state).not.toBeNull()
    expect(state?.contains(screen.getByRole('button', { name: '카테고리' }))).toBe(false)
    expect(state?.parentElement?.className).not.toContain('relative')
    expect(screen.getByRole('heading', { name: '분석 기록을 가져오지 못했어요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '홈으로' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('alert').classList.contains('text-center')).toBe(true)
  })

  it('scopes history query keys to the authenticated user', () => {
    const view = render(createElement(ProjectHistoryList))

    authState.user = { id: '99999999-9999-4999-8999-999999999991', email: 'second@example.com' }
    view.rerender(createElement(ProjectHistoryList))

    expect(queryKeys[0]).toEqual(['project-history', '99999999-9999-4999-8999-999999999992', null, null, null, 'NEWEST'])
    expect(queryKeys[1]).toEqual(['project-history', '99999999-9999-4999-8999-999999999991', null, null, null, 'NEWEST'])
    expect(queryOptions[0]?.refetchOnMount).toBe('always')
  })

  it.each(['QUEUED', 'METADATA_PENDING', 'ANALYZING', 'PERSISTING'] as const)('polls while a history item is %s', (status) => {
    render(createElement(ProjectHistoryList))

    const refetchInterval = queryOptions[0]?.refetchInterval
    expect(typeof refetchInterval).toBe('function')
    const getInterval = refetchInterval as (query: { state: { data: { pages: HistoryPageResponseDto[] } } }) => number | false

    expect(getInterval({
      state: {
        data: {
          pages: [{ ...historyData, items: [createReferenceItem(status, 1)] }],
        },
      },
    })).toBe(2500)
  })

  it.each([
    ['reference analysis', createReferenceItem('QUEUED', 1), '레퍼런스 1'],
    ['reference ideation', createPendingIdeationItem('QUEUED'), '처리 중인 기획 인사이트'],
  ] as const)('renders the in-progress marker and preview for %s', (_kind, item, title) => {
    historyData = { ...historyData, items: [item], totalElements: 1, totalPages: 1 }

    render(createElement(ProjectHistoryList))

    expect(screen.getByText(title)).toBeTruthy()
    expect(screen.getByRole('status', { name: '상태: 진행 중' })).toBeTruthy()
  })

  it('stops history polling when all loaded items are terminal', () => {
    render(createElement(ProjectHistoryList))

    const refetchInterval = queryOptions[0]?.refetchInterval
    expect(typeof refetchInterval).toBe('function')
    const getInterval = refetchInterval as (query: { state: { data: { pages: HistoryPageResponseDto[] } } }) => number | false

    expect(getInterval({
      state: {
        data: {
          pages: [{ ...historyData, items: [createReferenceItem('COMPLETED', 1), createReferenceItem('FAILED', 2), createReferenceItem('EXPIRED', 3)] }],
        },
      },
    })).toBe(false)
  })

  it('keeps filter changes in a draft until confirmation and removes the URL page parameter', async () => {
    currentSearchParams = new URLSearchParams('platform=YOUTUBE&sort=OLDEST&page=2')
    historyData = {
      items: [{
        itemType: 'PROJECT',
        itemId: projectId,
        status: 'COMPLETED',
        occurredAt: project.updatedAt,
        project,
        reference: null,
      }],
      page: 1,
      size: 5,
      totalElements: 6,
      totalPages: 2,
      hasPrevious: true,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.getByRole('button', { name: '카테고리' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '플랫폼' })).toBeTruthy()
    expect(screen.queryByText('정렬')).toBeNull()
    const sortTrigger = screen.getByRole('button', { name: '분석 기록 정렬' })
    expect(sortTrigger.className).toContain('font-14-rg')
    expect(sortTrigger.textContent).toContain('오래된순')
    const expiration = screen.getByText('2026.08.02 만료 · D-7')
    expect(expiration.className).toContain('text-red-300')
    expect(expiration.className).toContain('justify-self-end')
    const platformBadge = screen.getAllByText('YouTube Shorts')[1]
    const url = screen.getByText('https://youtube.com/shorts/project-1')
    expect(platformBadge.compareDocumentPosition(url) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '플랫폼' }))
    fireEvent.click(screen.getByRole('option', { name: 'Instagram' }))
    expect(router.push).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(router.push).toHaveBeenLastCalledWith('/projects?platform=INSTAGRAM&sort=OLDEST')

    fireEvent.click(sortTrigger)
    expect(screen.getByRole('listbox', { name: '분석 기록 정렬 옵션' })).toBeTruthy()
    fireEvent.click(screen.getByRole('option', { name: '최신순' }))
    expect(router.push).toHaveBeenLastCalledWith('/projects?platform=YOUTUBE&sort=NEWEST')
    await waitFor(() => expect(screen.queryByRole('listbox', { name: '분석 기록 정렬 옵션' })).toBeNull())

    fireEvent.click(sortTrigger)
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('listbox', { name: '분석 기록 정렬 옵션' })).toBeNull())
    fireEvent.click(sortTrigger)
    fireEvent.pointerDown(document.body)
    await waitFor(() => expect(screen.queryByRole('listbox', { name: '분석 기록 정렬 옵션' })).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('option', { name: '제품 소개' }))
    expect(router.push).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(router.push).toHaveBeenLastCalledWith('/projects?platform=YOUTUBE&sort=OLDEST&categoryId=55555555-5555-4555-8555-555555555555')
  })

  it('keeps item type in the query key and URL only after confirmation', () => {
    render(createElement(ProjectHistoryList))

    fireEvent.click(screen.getByRole('button', { name: '유형' }))
    fireEvent.click(screen.getByRole('option', { name: '기획 인사이트' }))
    expect(router.push).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '확인' }))

    expect(router.push).toHaveBeenCalledWith('/projects?itemType=COMMON')
    expect(queryKeys[0]).toEqual(['project-history', authState.user?.id, null, null, null, 'NEWEST'])
  })

  it('places category settings inside the category filter menu', () => {
    render(createElement(ProjectHistoryList))

    expect(screen.queryByRole('button', { name: '카테고리 설정' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '카테고리 설정' }))

    expect(screen.getByRole('dialog', { name: '카테고리 설정' })).toBeTruthy()
    expect(screen.getByRole('listbox', { name: '카테고리 목록' })).toBeTruthy()
  })

  it('shows and then removes only the expired notice query parameter', () => {
    currentSearchParams = new URLSearchParams('platform=TIKTOK&sort=OLDEST&page=3&notice=project-expired')

    render(createElement(ProjectHistoryList))

    expect(screen.getByRole('alert').textContent).toContain('보관기간이 만료되어 삭제된 프로젝트입니다')
    expect(router.replace).toHaveBeenCalledWith('/projects?platform=TIKTOK&sort=OLDEST')
  })

  it('renders legacy projects without platform filters or retention countdowns', () => {
    historyData = {
      items: [{
        itemType: 'PROJECT',
        itemId: '55555555-5555-4555-8555-555555555555',
        status: 'COMPLETED',
        occurredAt: project.updatedAt,
        project: {
          ...project,
          projectId: '55555555-5555-4555-8555-555555555555',
          title: '기존 프로젝트',
          benchmarkUrl: null,
          mainText: null,
          durationSeconds: null,
          generationRequestId: '66666666-6666-4666-8666-666666666666',
          platformType: null,
          retentionPlan: null,
          expiresAt: null,
          remainingDays: null,
          retentionStatus: 'LEGACY_EXEMPT',
        },
        reference: null,
      }],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.getByText('플랫폼 정보 없음')).toBeTruthy()
    expect(screen.getByText('보관기간 적용 제외')).toBeTruthy()
    expect(screen.getByText('썸네일 없음')).toBeTruthy()
    expect(screen.getByText('메인 텍스트 없음')).toBeTruthy()
    expect(screen.getByRole('button', { name: '플랫폼' })).toBeTruthy()
  })

  it('renders every reference status in the server-provided order and links to its status route', () => {
    historyData = {
      items: referenceStatuses.map(createReferenceItem),
      page: 0,
      size: 5,
      totalElements: 7,
      totalPages: 2,
      hasPrevious: false,
      hasNext: true,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.getAllByRole('status', { name: '상태: 진행 중' })).toHaveLength(4)
    expect(screen.getAllByRole('status', { name: '상태: 완료' })).toHaveLength(1)
    expect(screen.getAllByRole('status', { name: '상태: 실패' })).toHaveLength(1)
    expect(screen.getAllByRole('status', { name: '상태: 만료' })).toHaveLength(1)
    const progressStatus = screen.getAllByRole('status', { name: '상태: 진행 중' })[0]
    const completedStatus = screen.getAllByRole('status', { name: '상태: 완료' })[0]
    const failedStatus = screen.getAllByRole('status', { name: '상태: 실패' })[0]
    const expiredStatus = screen.getAllByRole('status', { name: '상태: 만료' })[0]
    expect(progressStatus.firstElementChild?.className).toContain('bg-amber-300')
    expect(completedStatus.firstElementChild?.className).toContain('bg-emerald-400')
    expect(failedStatus.firstElementChild?.className).toContain('bg-red-400')
    expect(expiredStatus.firstElementChild?.className).toContain('bg-slate-400')
    for (const statusElement of [progressStatus, completedStatus, failedStatus, expiredStatus]) {
      expect(statusElement.className).toContain('font-12-md')
      expect(statusElement.className).toContain('rounded-full')
      expect(statusElement.className).toContain('bg-black/70')
      expect(statusElement.className).toContain('backdrop-blur-sm')
    }
    expect(screen.queryByText('접수 대기')).toBeNull()
    expect(screen.queryByText('메타데이터 확인 중')).toBeNull()
    expect(screen.queryByText('분석 중')).toBeNull()
    expect(screen.queryByText('결과 저장 중')).toBeNull()
    expect(screen.getByText('레퍼런스 1').closest('a')?.getAttribute('href')).toBe(`/reference?referenceAnalysisId=${referenceId(1)}`)
    expect(screen.getByText('레퍼런스 6').closest('a')?.getAttribute('href')).toBe(`/reference?referenceAnalysisId=${referenceId(6)}`)
    expect(screen.getByText('보관 기간이 만료되어 이 결과를 확인할 수 없어요.')).toBeTruthy()
    expect(screen.getByText('요청을 처리하는 중 문제가 발생했어요. 목록에서 작업 상태를 확인해 주세요.').className).toContain('font-14-rg')
    expect(screen.queryByRole('button', { name: '더 불러오기' })).toBeNull()
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    expect(fetchNextPage).toHaveBeenCalledTimes(1)
  })

  it('lazy-loads the official player behind a reference card', async () => {
    historyData = {
      items: [createReferenceItem('COMPLETED', 1)],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.queryByTitle('레퍼런스 1 공식 플레이어')).toBeNull()
    act(() => intersectionCallbacks[0]([{ isIntersecting: true }]))
    const player = await screen.findByTitle('레퍼런스 1 공식 플레이어')
    expect(player.getAttribute('src')).toBe('https://www.youtube.com/embed/video-1')
    expect(player.className).toContain('pointer-events-none')

    fireEvent.load(player)
    act(() => intersectionCallbacks[0]([{ isIntersecting: false }]))
    expect(screen.queryByTitle('레퍼런스 1 공식 플레이어')).toBeNull()
    expect(cardLink('레퍼런스 1').getAttribute('href')).toContain(referenceId(1))

    act(() => intersectionCallbacks[0]([{ isIntersecting: true }]))
    const reloadedPlayer = await screen.findByTitle('레퍼런스 1 공식 플레이어')
    expect(reloadedPlayer).not.toBe(player)
    expect(reloadedPlayer.getAttribute('src')).toBe('https://www.youtube.com/embed/video-1')

    act(() => intersectionCallbacks[0]([{ isIntersecting: true }, { isIntersecting: false }]))
    expect(screen.queryByTitle('레퍼런스 1 공식 플레이어')).toBeNull()
  })

  it('keeps a loaded desktop player while scrolling nearby and removes it farther away', () => {
    window.matchMedia = (query) => ({ matches: query === '(min-width: 1024px) and (hover: hover) and (pointer: fine)', media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() })
    historyData = { ...historyData, items: [createReferenceItem('COMPLETED', 1)] }
    render(createElement(ProjectHistoryList))

    const nearIndex = intersectionOptions.findIndex((options) => options?.rootMargin === '200px 0px')
    act(() => intersectionCallbacks[nearIndex]([{ isIntersecting: true }]))
    const player = screen.getByTitle('레퍼런스 1 공식 플레이어')
    fireEvent.load(player)
    const farIndex = intersectionOptions.findIndex((options) => options?.rootMargin !== '200px 0px')
    act(() => intersectionCallbacks[farIndex]([{ isIntersecting: true }]))
    act(() => intersectionCallbacks[nearIndex]([{ isIntersecting: false }]))
    expect(screen.getByTitle('레퍼런스 1 공식 플레이어')).toBe(player)

    act(() => intersectionCallbacks[nearIndex]([{ isIntersecting: true }]))
    expect(screen.getByTitle('레퍼런스 1 공식 플레이어')).toBe(player)
    act(() => intersectionCallbacks[nearIndex]([{ isIntersecting: false }]))
    act(() => intersectionCallbacks[farIndex]([{ isIntersecting: false }]))
    expect(screen.queryByTitle('레퍼런스 1 공식 플레이어')).toBeNull()
  })

  it('starts at most two embeds and releases a loading slot when a card leaves view', async () => {
    historyData = { items: [1, 2, 3].map((id) => createReferenceItem('COMPLETED', id)), page: 0, size: 20, totalElements: 3, totalPages: 1, hasPrevious: false, hasNext: false }
    render(createElement(ProjectHistoryList))
    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    expect(await screen.findByTitle('레퍼런스 1 공식 플레이어')).toBeTruthy()
    expect(screen.getByTitle('레퍼런스 2 공식 플레이어')).toBeTruthy()
    expect(screen.queryByTitle('레퍼런스 3 공식 플레이어')).toBeNull()

    act(() => intersectionCallbacks[0]([{ isIntersecting: false }]))
    expect(screen.queryByTitle('레퍼런스 1 공식 플레이어')).toBeNull()
    expect(await screen.findByTitle('레퍼런스 3 공식 플레이어')).toBeTruthy()
  })

  it('cancels an offscreen queued embed and advances the queue when a player loads', async () => {
    historyData = { items: [1, 2, 3, 4].map((id) => createReferenceItem('COMPLETED', id)), page: 0, size: 20, totalElements: 4, totalPages: 1, hasPrevious: false, hasNext: false }
    render(createElement(ProjectHistoryList))
    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    const first = await screen.findByTitle('레퍼런스 1 공식 플레이어')
    act(() => intersectionCallbacks[2]([{ isIntersecting: false }]))
    fireEvent.load(first)
    expect(screen.queryByTitle('레퍼런스 3 공식 플레이어')).toBeNull()
    expect(await screen.findByTitle('레퍼런스 4 공식 플레이어')).toBeTruthy()
  })

  it('removes stalled players and lets the next visible embed load', () => {
    vi.useFakeTimers()
    try {
      historyData = { items: [1, 2, 3].map((id) => createReferenceItem('COMPLETED', id)), page: 0, size: 20, totalElements: 3, totalPages: 1, hasPrevious: false, hasNext: false }
      render(createElement(ProjectHistoryList))
      act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
      expect(screen.queryByTitle('레퍼런스 3 공식 플레이어')).toBeNull()

      act(() => vi.advanceTimersByTime(15000))
      expect(screen.queryByTitle('레퍼런스 1 공식 플레이어')).toBeNull()
      expect(screen.queryByTitle('레퍼런스 2 공식 플레이어')).toBeNull()
      expect(screen.getByTitle('레퍼런스 3 공식 플레이어')).toBeTruthy()
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it('uses neutral copy when the current filter has no history items', () => {
    render(createElement(ProjectHistoryList))

    expect(screen.getByText('현재 필터에 해당하는 분석 기록이 아직 없어요.')).toBeTruthy()
    expect(screen.queryByText('완료된 프로젝트가 아직 없어요.')).toBeNull()
  })

  it('renders the Common card mosaic in saved leaf order with platform fallback slots', () => {
    const commonId = '77777777-7777-4777-8777-777777777777'
    historyData = {
      items: [{
        itemType: 'COMMON',
        itemId: commonId,
        status: 'COMPLETED',
        occurredAt: '2026-08-01T03:00:00.000Z',
        project: null,
        reference: null,
        common: {
          commonAnalysisId: commonId,
          status: 'COMPLETED',
          sourceIds: ['88888888-8888-4888-8888-888888888888', '99999999-9999-4999-8999-999999999999'],
          referenceAnalysisIds: [],
          title: '기획 인사이트',
          categoryIds: [],
          platforms: ['INSTAGRAM', 'TIKTOK', 'YOUTUBE', 'TIKTOK'],
          failure: null,
          createdAt: '2026-08-01T03:00:00.000Z',
          updatedAt: '2026-08-01T03:00:00.000Z',
          thumbnailMosaic: [
            { sourceId: '88888888-8888-4888-8888-888888888888', platform: 'YOUTUBE', thumbnailUrl: 'https://cdn.example.com/common.jpg' },
            { sourceId: '99999999-9999-4999-8999-999999999999', platform: 'INSTAGRAM', thumbnailUrl: null },
          ],
        },
      }],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))

    expect(screen.queryByRole('img', { name: /기획 인사이트 썸네일/ })).toBeNull()
    expect(screen.getAllByText('불러오는 중').length).toBeGreaterThan(0)
    expect(screen.getByText('Instagram · TikTok · YouTube Shorts')).toBeTruthy()
    expect(screen.getAllByText('기획 인사이트').length).toBeGreaterThan(0)
  })

  it('keeps the empty Common platform fallback label', () => {
    const commonWithoutPlatforms = HistoryItemSchema.parse({
      ...completedHistorySelectedReferencesNull,
      common: {
        ...completedHistorySelectedReferencesNull.common,
        platforms: [],
        thumbnailMosaic: [],
      },
    })
    historyData = { items: [commonWithoutPlatforms], page: 0, size: 20, totalElements: 1, totalPages: 1, hasPrevious: false, hasNext: false }

    render(createElement(ProjectHistoryList))

    expect(screen.getByText('플랫폼 정보 없음')).toBeTruthy()
  })

  it('lazy-loads valid Common selected references and uses a text placeholder for null video metadata', async () => {
    const validCommon = HistoryItemSchema.parse({
      ...completedHistorySelectedReferences,
      common: {
        ...completedHistorySelectedReferences.common,
        thumbnailMosaic: [
          { sourceId: '11111111-1111-4111-8111-111111111111', platform: 'YOUTUBE', thumbnailUrl: 'https://cdn.example.com/common-embed.jpg' },
          { sourceId: '22222222-2222-4222-8222-222222222222', platform: 'INSTAGRAM', thumbnailUrl: 'https://cdn.example.com/common-fallback.jpg' },
        ],
      },
    })
    const nullCommon = HistoryItemSchema.parse({
      ...completedHistorySelectedReferencesNull,
      common: {
        ...completedHistorySelectedReferencesNull.common,
        thumbnailMosaic: [
          { sourceId: '11111111-1111-4111-8111-111111111111', platform: 'YOUTUBE', thumbnailUrl: 'https://cdn.example.com/common-null.jpg' },
          { sourceId: '22222222-2222-4222-8222-222222222222', platform: 'INSTAGRAM', thumbnailUrl: null },
        ],
      },
    })
    historyData = { items: [validCommon, nullCommon], page: 0, size: 20, totalElements: 2, totalPages: 1, hasPrevious: false, hasNext: false }

    render(createElement(ProjectHistoryList))

    expect(screen.queryByTitle('YouTube Shorts 기획 인사이트 공식 플레이어')).toBeNull()
    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    const player = await screen.findByTitle('YouTube Shorts 기획 인사이트 공식 플레이어')
    await waitFor(() => expect(player.getAttribute('src')).toBe('https://www.youtube.com/embed/yt-history-1'))
    expect(screen.queryByRole('img', { name: /기획 인사이트 썸네일/ })).toBeNull()
    expect(screen.getAllByText('불러오는 중').length).toBeGreaterThan(0)
  })

  it('keeps two Common embeds in independent half-width grid cells with no thumbnail mosaic', async () => {
    const commonWithTwoEmbeds = HistoryItemSchema.parse({
      ...completedHistorySelectedReferences,
      common: {
        ...completedHistorySelectedReferences.common,
        thumbnailMosaic: [],
        selectedReferences: [
          completedHistorySelectedReferences.common.selectedReferences[0],
          {
            ...completedHistorySelectedReferences.common.selectedReferences[1],
            platform: 'TIKTOK',
            platformVideoId: '7675757408563563796',
            sourceUrl: 'https://www.tiktok.com/@bukae/video/7675757408563563796',
          },
        ],
      },
    })
    historyData = { items: [commonWithTwoEmbeds], page: 0, size: 20, totalElements: 1, totalPages: 1, hasPrevious: false, hasNext: false }

    render(createElement(ProjectHistoryList))

    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    const youtubePlayer = await screen.findByTitle('YouTube Shorts 기획 인사이트 공식 플레이어')
    const tiktokPlayer = screen.getByTitle('TikTok 기획 인사이트 공식 플레이어') as HTMLIFrameElement
    const youtubeCell = youtubePlayer.parentElement?.parentElement
    const tiktokCell = tiktokPlayer.parentElement?.parentElement
    expect(youtubeCell).not.toBe(tiktokCell)
    expect(youtubeCell?.className).toContain('relative')
    expect(youtubeCell?.className).toContain('min-h-0')
    expect(tiktokCell?.className).toContain('relative')
    expect(tiktokCell?.className).toContain('min-h-0')
    expect(youtubeCell?.parentElement?.className).toContain('grid-cols-2')

    act(() => intersectionCallbacks.forEach((callback) => callback([{ isIntersecting: true }])))
    await waitFor(() => expect(youtubePlayer.getAttribute('src')).toBe('https://www.youtube.com/embed/yt-history-1'))
    await waitFor(() => expect(tiktokPlayer.getAttribute('src')).toBe('https://www.tiktok.com/player/v1/7675757408563563796'))
  })

  it('shows available snapshot metrics including real zero and omits unavailable metrics', () => {
    const reference = createReferenceItem('COMPLETED', 1)
    historyData = { items: [{ ...reference, reference: { ...reference.reference, sourceMetadata: { viewCount: 0, likeCount: 123, shareCount: null, collectedAt: '2026-10-27T05:30:00Z' } } }], page: 0, size: 20, hasPrevious: false, hasNext: false }
    render(createElement(ProjectHistoryList))
    const overlay = cardLink('레퍼런스 1').querySelector('[data-source-metadata]') as HTMLElement
    expect(within(overlay).getByText('0')).toBeTruthy()
    expect(within(overlay).getByText('123')).toBeTruthy()
    expect(within(overlay).queryByText('공유')).toBeNull()
    expect(within(overlay).queryByText('댓글')).toBeNull()
    expect(within(overlay).getByText('10.27 14:30 수집 (KST)')).toBeTruthy()
    expect(within(overlay).getByText('분석 보기')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^선택$/ }))
    expect(cardLink('레퍼런스 1').querySelector('[data-source-metadata]')).toBeNull()
  })

  it.each([
    [2, 'grid-cols-2'],
    [3, 'grid-cols-3'],
    [4, 'grid-cols-2'],
    [5, 'grid-cols-3'],
  ])('uses %s Common mosaic slots with %s', (slotCount, gridClass) => {
    const sourceIds = Array.from({ length: slotCount }, (_, index) => `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`)
    const commonWithSlots = HistoryItemSchema.parse({
      ...completedHistorySelectedReferences,
      common: {
        ...completedHistorySelectedReferences.common,
        sourceIds,
        referenceAnalysisIds: Array.from({ length: slotCount }, (_, index) => `20000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`),
        thumbnailMosaic: sourceIds.map((sourceId, index) => ({ sourceId, platform: 'YOUTUBE' as const, thumbnailUrl: index === 0 ? 'https://cdn.example.com/common-grid.jpg' : null })),
        selectedReferences: null,
      },
    })
    historyData = { items: [commonWithSlots], page: 0, size: 20, totalElements: 1, totalPages: 1, hasPrevious: false, hasNext: false }

    const { container } = render(createElement(ProjectHistoryList))

    const grid = container.querySelector('a > div.absolute > div.grid')
    expect(grid?.className).toContain(gridClass)
    expect(grid?.children).toHaveLength(slotCount)
  })

  it('sends selected card identities and follows the canonical Common status route', async () => {
    const commonId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    historyData = {
      items: [createReferenceItem('COMPLETED', 1), createReferenceItem('COMPLETED', 2)],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }
    createReferenceIdeation.mockResolvedValue({ referenceIdeationId: commonId })

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 1 선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 2 선택' }))
    fireEvent.click(screen.getByRole('button', { name: '기획 인사이트' }))

    await waitFor(() => expect(createReferenceIdeation).toHaveBeenCalledWith({
      sources: [
        { sourceId: '44444444-4444-4444-8444-000000000001', referenceAnalysisId: referenceId(1) },
        { sourceId: '44444444-4444-4444-8444-000000000002', referenceAnalysisId: referenceId(2) },
      ],
    }, expect.any(String)))
    expect(router.push).toHaveBeenLastCalledWith(`/reference?referenceIdeationId=${commonId}`)
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['user-plan'] })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['user-plan'] })
    expect(refreshProjectHistoryAfterCreate).toHaveBeenCalledWith(expect.anything(), authState.user?.id)
  })

  it('guards duplicate history submissions and reuses key after failure retry', async () => {
    let rejectRequest: ((reason?: unknown) => void) | undefined
    createReferenceIdeation.mockImplementationOnce(() => new Promise((_, reject) => { rejectRequest = reject }))
    createReferenceIdeation.mockResolvedValue({ referenceIdeationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })
    historyData = {
      items: [createReferenceItem('COMPLETED', 1), createReferenceItem('COMPLETED', 2)],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 1 선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 2 선택' }))
    const submit = screen.getByRole('button', { name: '기획 인사이트' })
    fireEvent.click(submit)
    fireEvent.click(submit)
    await waitFor(() => expect(createReferenceIdeation).toHaveBeenCalledTimes(1))
    const firstKey = createReferenceIdeation.mock.calls[0]?.[1]
    rejectRequest?.(new Error('unavailable'))
    await waitFor(() => expect(screen.getByText('기획 인사이트를 시작하지 못했어요. 다시 시도해주세요')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '기획 인사이트' }))
    await waitFor(() => expect(createReferenceIdeation).toHaveBeenCalledTimes(2))
    expect(createReferenceIdeation.mock.calls[1]?.[1]).toBe(firstKey)
  })

  it.each([
    ['PLAN001', 'Escape'],
    ['PLAN002', 'X'],
  ] as const)('shows the Pro dialog for %s and closes with %s without losing selection', async (code, closeMethod) => {
    createReferenceIdeation.mockRejectedValue(new ServiceResponseError('create', 403, JSON.stringify({ code })))
    historyData = {
      items: [createReferenceItem('COMPLETED', 1), createReferenceItem('COMPLETED', 2)],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 1 선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 2 선택' }))
    const submit = screen.getByRole('button', { name: '기획 인사이트' })
    fireEvent.click(submit)

    expect(await screen.findByRole('dialog', { name: code === 'PLAN001' ? 'Beta 체험을 모두 사용했어요' : 'Pro 구독이 필요한 기능이에요' })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: '요금제 확인' })).toHaveLength(1)
    expect(screen.queryByText('기획 인사이트를 시작하지 못했어요. 다시 시도해주세요')).toBeNull()
    expect(screen.getByText('2개 선택 중')).toBeTruthy()
    expect(createReferenceIdeation).toHaveBeenCalledTimes(1)

    if (closeMethod === 'Escape') fireEvent.keyDown(document, { key: 'Escape' })
    else fireEvent.click(screen.getByRole('button', { name: '요금제 안내 닫기' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: '기획 인사이트' })).toBeNull())
    expect(document.activeElement).toBe(submit)
    expect(screen.getByText('2개 선택 중')).toBeTruthy()
    expect(createReferenceIdeation).toHaveBeenCalledTimes(1)
  })

  it('keeps Common admission disabled when any selected card is non-terminal', () => {
    historyData = {
      items: [createReferenceItem('QUEUED', 1), createReferenceItem('COMPLETED', 2)],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 1 선택' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '레퍼런스 2 선택' }))

    expect((screen.getByRole('button', { name: '기획 인사이트' }) as HTMLButtonElement).disabled).toBe(true)
    expect(createReferenceIdeation).not.toHaveBeenCalled()
  })

  it('opens selection mode with the requested floating actions and rejects in-progress cards', () => {
    historyData = {
      items: [createReferenceItem('QUEUED', 1), createReferenceItem('COMPLETED', 2)],
      page: 0,
      size: 20,
      totalElements: 2,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))
    expect(screen.queryByRole('toolbar', { name: '선택한 분석 기록 작업' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    expect(screen.getByRole('toolbar', { name: '선택한 분석 기록 작업' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '전체 선택' })).toBeNull()
    expect(screen.getByText('0개 선택 중')).toBeTruthy()
    expect(screen.getByRole('button', { name: '기획 인사이트' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '삭제' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '취소' })).toBeTruthy()

    fireEvent.click(cardLink('레퍼런스 1'))
    expect(screen.getByText('완료되거나 실패한 분석만 선택할 수 있어요')).toBeTruthy()
    expect(screen.getByText('0개 선택 중')).toBeTruthy()

    fireEvent.click(cardLink('레퍼런스 2'))
    expect(screen.getByText('1개 선택 중')).toBeTruthy()
  })

  it('keeps normal card href navigation and turns selection-mode card clicks into selection toggles', () => {
    historyData = {
      items: [createReferenceItem('COMPLETED', 1)],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))
    const initialCardLink = cardLink('레퍼런스 1')
    expect(initialCardLink.href).toContain(`/reference?referenceAnalysisId=${referenceId(1)}`)
    expect(router.push).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    expect(screen.queryByText('전체 선택')).toBeNull()
    const selectionCardLink = cardLink('레퍼런스 1')
    expect(selectionCardLink).toBe(initialCardLink)
    fireEvent.click(selectionCardLink)

    expect(router.push).not.toHaveBeenCalled()
    expect(screen.getByText('1개 선택 중')).toBeTruthy()
  })

  it('allows completed and failed cards to be selected but blocks ideation with a failed card', () => {
    historyData = {
      items: [createReferenceItem('QUEUED', 1), createReferenceItem('COMPLETED', 2), createReferenceItem('FAILED', 3)],
      page: 0,
      size: 20,
      totalElements: 3,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    expect(screen.queryByRole('button', { name: '전체 선택' })).toBeNull()
    fireEvent.click(cardLink('레퍼런스 1'))
    fireEvent.click(cardLink('레퍼런스 2'))
    fireEvent.click(cardLink('레퍼런스 2'))

    expect((screen.getByRole('checkbox', { name: '레퍼런스 1 선택' }) as HTMLInputElement).checked).toBe(false)
    expect((screen.getByRole('checkbox', { name: '레퍼런스 2 선택' }) as HTMLInputElement).checked).toBe(false)
    expect((screen.getByRole('checkbox', { name: '레퍼런스 3 선택' }) as HTMLInputElement).checked).toBe(false)
    expect(screen.getByText('0개 선택 중')).toBeTruthy()

    fireEvent.click(cardLink('레퍼런스 2'))
    fireEvent.click(cardLink('레퍼런스 3'))

    expect((screen.getByRole('checkbox', { name: '레퍼런스 3 선택' }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getByText('2개 선택 중')).toBeTruthy()
    expect((screen.getByRole('button', { name: '기획 인사이트' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: '삭제' }) as HTMLButtonElement).disabled).toBe(false)
    expect(createReferenceIdeation).not.toHaveBeenCalled()
  })

  it.each(['COMPLETED', 'FAILED'] as const)('deletes selected %s cards and supports five-second undo', async (status) => {
    historyData = {
      items: [createReferenceItem(status, 1)],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }
    updateHistoryItems.mockResolvedValue(undefined)

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '선택' }))
    fireEvent.click(cardLink('레퍼런스 1'))
    fireEvent.click(screen.getByRole('button', { name: '삭제' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }))

    await waitFor(() => expect(updateHistoryItems).toHaveBeenCalledWith({
      items: [{ itemType: 'REFERENCE', itemId: referenceId(1) }],
      visibility: 'HIDDEN',
    }))
    expect(screen.getByText('프로젝트를 삭제했어요')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }))
    await waitFor(() => expect(updateHistoryItems).toHaveBeenLastCalledWith({
      items: [{ itemType: 'REFERENCE', itemId: referenceId(1) }],
      visibility: 'VISIBLE',
    }))
  })

  it('uses the vertical menu with rename and delete labels and preserves soft-hide transport', async () => {
    historyData = {
      items: [createReferenceItem('COMPLETED', 1)],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }
    updateHistoryItem.mockResolvedValue(undefined)

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 1 메뉴' }))
    expect(screen.getByRole('menuitem', { name: '이름 변경' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: '삭제' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: '숨기기' })).toBeNull()
    expect(document.querySelector('.lucide-ellipsis-vertical')).toBeTruthy()

    fireEvent.click(screen.getByRole('menuitem', { name: '삭제' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }))
    await waitFor(() => expect(updateHistoryItem).toHaveBeenCalledWith('REFERENCE', referenceId(1), { visibility: 'HIDDEN' }))
    expect(screen.getByText('프로젝트를 삭제했어요')).toBeTruthy()
  })

  it('opens the product rename modal and sends one trimmed title', async () => {
    historyData = {
      items: [createReferenceItem('COMPLETED', 1)],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }

    updateHistoryItem.mockResolvedValue(undefined)

    render(createElement(ProjectHistoryList))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 1 메뉴' }))
    fireEvent.click(screen.getByRole('menuitem', { name: '이름 변경' }))
    const input = screen.getByLabelText('프로젝트 이름')
    fireEvent.change(input, { target: { value: '  새 레퍼런스 제목  ' } })
    fireEvent.submit(input.closest('form')!)

    await waitFor(() => expect(updateHistoryItem).toHaveBeenCalledWith('REFERENCE', referenceId(1), { title: '새 레퍼런스 제목' }))
    expect(updateHistoryItem).toHaveBeenCalledTimes(1)
  })
})
