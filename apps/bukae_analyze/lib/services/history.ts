import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import {
  HistoryPageResponseSchema,
  type HistoryPageResponseDto,
  type HistoryPlatform,
  type HistorySort,
} from '@/lib/types/api/history'

export interface HistoryRequest {
  page?: number
  size?: number
  platform?: HistoryPlatform
  sort?: HistorySort
}

export async function getHistory({
  page = 0,
  size = 5,
  platform,
  sort = 'NEWEST',
}: HistoryRequest = {}): Promise<HistoryPageResponseDto> {
  const params = new URLSearchParams({
    page: String(Math.max(0, page)),
    size: String(Math.min(20, Math.max(1, size))),
    ...(platform ? { platform } : {}),
    sort,
  })

  const response = await apiFetch(`${API_ENDPOINTS.history}?${params.toString()}`)
  await throwServiceResponseError(response, '분석 기록 조회 실패')
  return HistoryPageResponseSchema.parse(await response.json())
}
