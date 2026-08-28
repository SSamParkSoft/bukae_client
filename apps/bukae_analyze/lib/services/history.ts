import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import { CommonReferenceStatusResponseSchema, type CommonReferenceStatusResponseDto } from '@/lib/types/api/referenceIntelligence'
import {
  HistoryPageResponseSchema,
  type HistoryPageResponseDto,
  type HistoryPlatform,
  type HistorySort,
  type HistoryMutationRequestDto,
  type HistoryBatchVisibilityRequestDto,
  CreateCommonHistoryRequestSchema,
  type CreateCommonHistoryRequestDto,
  type HistoryItemType,
} from '@/lib/types/api/history'

export interface HistoryRequest {
  page?: number
  size?: number
  platform?: HistoryPlatform
  sort?: HistorySort
  categoryId?: string
}

export async function getHistory({
  page = 0,
  size = 20,
  platform,
  sort = 'NEWEST',
  categoryId,
}: HistoryRequest = {}): Promise<HistoryPageResponseDto> {
  const params = new URLSearchParams({
    page: String(Math.max(0, page)),
    size: String(Math.min(20, Math.max(1, size))),
    ...(platform ? { platform } : {}),
    ...(categoryId ? { categoryId } : {}),
    sort,
  })

  const response = await apiFetch(`${API_ENDPOINTS.history}?${params.toString()}`)
  await throwServiceResponseError(response, '분석 기록 조회 실패')
  return HistoryPageResponseSchema.parse(await response.json())
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `history-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function mutationHeaders(idempotencyKey: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'Idempotency-Key': idempotencyKey,
  }
}

export async function updateHistoryItem(
  itemType: HistoryItemType,
  itemId: string,
  request: HistoryMutationRequestDto,
  idempotencyKey = createIdempotencyKey()
): Promise<void> {
  const response = await apiFetch(API_ENDPOINTS.historyItem(itemType, itemId), {
    method: 'PATCH',
    headers: mutationHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '분석 기록 변경 실패')
}

export async function updateHistoryItems(
  request: HistoryBatchVisibilityRequestDto,
  idempotencyKey = createIdempotencyKey()
): Promise<void> {
  const response = await apiFetch(API_ENDPOINTS.historyItems, {
    method: 'PATCH',
    headers: mutationHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '분석 기록 변경 실패')
}

export async function createCommonHistory(
  request: CreateCommonHistoryRequestDto,
  idempotencyKey = createIdempotencyKey()
): Promise<CommonReferenceStatusResponseDto> {
  const parsedRequest = CreateCommonHistoryRequestSchema.parse(request)
  const response = await apiFetch(API_ENDPOINTS.historyCommon, {
    method: 'POST',
    headers: mutationHeaders(idempotencyKey),
    body: JSON.stringify(parsedRequest),
  })
  await throwServiceResponseError(response, '공통 분석 요청 실패')
  return CommonReferenceStatusResponseSchema.parse(await response.json())
}
