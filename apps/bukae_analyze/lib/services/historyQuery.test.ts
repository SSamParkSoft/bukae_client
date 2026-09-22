import { QueryClient, type InfiniteData } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HistoryPageResponseDto } from '@/lib/types/api/history'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => ({ getHistory: vi.fn() }))
vi.mock('./history', () => ({ getHistory: mocks.getHistory }))

import { projectHistoryQueryKey, refreshProjectHistoryAfterCreate } from './historyQuery'

function page(pageNumber: number, totalElements: number, hasNext = false): HistoryPageResponseDto {
  return {
    items: [],
    page: pageNumber,
    size: 20,
    totalElements,
    totalPages: hasNext ? pageNumber + 2 : pageNumber + 1,
    hasPrevious: pageNumber > 0,
    hasNext,
  }
}

function infinite(...pages: HistoryPageResponseDto[]): InfiniteData<HistoryPageResponseDto, number> {
  return { pages, pageParams: pages.map(({ page: pageNumber }) => pageNumber) }
}

const user = (id: string) => ({ id, email: `${id}@example.com`, name: id, profileImageUrl: null })

afterEach(() => {
  mocks.getHistory.mockReset()
  useAuthStore.getState().clearUser()
})

describe('refreshProjectHistoryAfterCreate', () => {
  it('publishes the newest first page without waiting for an old cached tail or stale in-flight response', async () => {
    useAuthStore.getState().setUser(user('user-a'))
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const key = projectHistoryQueryKey('user-a')
    queryClient.setQueryData(key, infinite(page(0, 40, true), page(1, 40)))

    let resolveStale: ((value: HistoryPageResponseDto) => void) | undefined
    const staleFetch = queryClient.fetchInfiniteQuery({
      queryKey: key,
      initialPageParam: 0,
      queryFn: () => new Promise<HistoryPageResponseDto>((resolve) => { resolveStale = resolve }),
      getNextPageParam: (lastPage) => lastPage.hasNext ? lastPage.page + 1 : undefined,
      pages: 1,
    })
    await vi.waitFor(() => expect(resolveStale).toBeTypeOf('function'))

    let resolveFresh: ((value: HistoryPageResponseDto) => void) | undefined
    mocks.getHistory.mockImplementation(() => new Promise<HistoryPageResponseDto>((resolve) => { resolveFresh = resolve }))
    const refresh = refreshProjectHistoryAfterCreate(queryClient, 'user-a')

    await vi.waitFor(() => expect(mocks.getHistory).toHaveBeenCalledWith({ page: 0, size: 20 }))
    expect(queryClient.getQueryData<InfiniteData<HistoryPageResponseDto, number>>(key)).toEqual(infinite(page(0, 40, true)))

    resolveFresh?.(page(0, 1))
    await refresh
    expect(queryClient.getQueryData<InfiniteData<HistoryPageResponseDto, number>>(key)).toEqual(infinite(page(0, 1)))

    resolveStale?.(page(0, 99))
    await staleFetch.catch(() => undefined)
    expect(queryClient.getQueryData<InfiniteData<HistoryPageResponseDto, number>>(key)).toEqual(infinite(page(0, 1)))
  })

  it('trims only the captured user histories while preserving filters and other users', async () => {
    useAuthStore.getState().setUser(user('user-a'))
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const filteredKey = projectHistoryQueryKey('user-a', { itemType: 'REFERENCE', platform: 'YOUTUBE', categoryId: 'category-a', sort: 'OLDEST' })
    const otherUserKey = projectHistoryQueryKey('user-b')
    queryClient.setQueryData(filteredKey, infinite(page(0, 40, true), page(1, 40)))
    queryClient.setQueryData(otherUserKey, infinite(page(0, 60, true), page(1, 60)))
    mocks.getHistory.mockResolvedValue(page(0, 1))

    await refreshProjectHistoryAfterCreate(queryClient, 'user-a')

    expect(queryClient.getQueryData<InfiniteData<HistoryPageResponseDto, number>>(filteredKey)?.pages).toEqual([page(0, 40, true)])
    expect(queryClient.getQueryData(otherUserKey)).toEqual(infinite(page(0, 60, true), page(1, 60)))
  })

  it('keeps the accepted cached result when the background refresh fails', async () => {
    useAuthStore.getState().setUser(user('user-a'))
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const key = projectHistoryQueryKey('user-a')
    queryClient.setQueryData(key, infinite(page(0, 40, true), page(1, 40)))
    mocks.getHistory.mockRejectedValue(new Error('offline'))

    await expect(refreshProjectHistoryAfterCreate(queryClient, 'user-a')).resolves.toBeUndefined()
    expect(queryClient.getQueryData<InfiniteData<HistoryPageResponseDto, number>>(key)?.pages).toEqual([page(0, 40, true)])
  })

  it('skips a captured user refresh after the authenticated account changes', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const capturedKey = projectHistoryQueryKey('user-a')
    queryClient.setQueryData(capturedKey, infinite(page(0, 40, true), page(1, 40)))
    useAuthStore.getState().setUser(user('user-b'))

    await refreshProjectHistoryAfterCreate(queryClient, 'user-a')

    expect(mocks.getHistory).not.toHaveBeenCalled()
    expect(queryClient.getQueryData(capturedKey)).toEqual(infinite(page(0, 40, true), page(1, 40)))
  })
})
