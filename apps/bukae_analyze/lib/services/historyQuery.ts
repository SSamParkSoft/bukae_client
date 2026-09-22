import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import type { HistoryItemType, HistoryPageResponseDto, HistoryPlatform, HistorySort } from '@/lib/types/api/history'
import { useAuthStore } from '@/store/useAuthStore'
import { getHistory } from './history'

export const PROJECT_HISTORY_PAGE_SIZE = 20

type ProjectHistoryQueryFilters = {
  itemType?: HistoryItemType | null
  platform?: HistoryPlatform | null
  categoryId?: string | null
  sort?: HistorySort
}

export function projectHistoryQueryKey(
  userId: string | null,
  { itemType = null, platform = null, categoryId = null, sort = 'NEWEST' }: ProjectHistoryQueryFilters = {}
) {
  return ['project-history', userId, itemType, platform, categoryId, sort] as const
}

export async function refreshProjectHistoryAfterCreate(queryClient: QueryClient, userId: string | null): Promise<void> {
  if (!userId) return
  const queryKey = ['project-history', userId] as const
  const isCurrentUser = () => useAuthStore.getState().user?.id === userId

  try {
    if (!isCurrentUser()) return
    await queryClient.cancelQueries({ queryKey })
    if (!isCurrentUser()) return
    queryClient.setQueriesData<InfiniteData<HistoryPageResponseDto, number>>({ queryKey }, (current) => current ? {
      pages: current.pages.slice(0, 1),
      pageParams: current.pageParams.slice(0, 1),
    } : current)
    await queryClient.invalidateQueries({ queryKey, refetchType: 'none' })
    await queryClient.prefetchInfiniteQuery({
      queryKey: projectHistoryQueryKey(userId),
      initialPageParam: 0,
      queryFn: async ({ pageParam }) => {
        if (!isCurrentUser()) throw new Error('Project history owner changed')
        const page = await getHistory({ page: pageParam, size: PROJECT_HISTORY_PAGE_SIZE })
        if (!isCurrentUser()) throw new Error('Project history owner changed')
        return page
      },
      getNextPageParam: (lastPage) => lastPage.hasNext ? lastPage.page + 1 : undefined,
      pages: 1,
    })
  } catch {
    // History refresh is best-effort after the create request was accepted.
  }
}
