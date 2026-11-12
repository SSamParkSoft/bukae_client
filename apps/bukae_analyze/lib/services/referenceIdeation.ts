import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'
import { mapReferenceIdeation, mapReferenceIdeationArtifactUse, mapReferenceIdeationHistory } from './mappers/referenceIdeationMapper'
import {
  CreateReferenceIdeationRequestSchema,
  ReferenceIdeationArtifactIdempotencyKeySchema,
  ReferenceIdeationArtifactUseRequestSchema,
  ReferenceIdeationArtifactUseResponseSchema,
  ReferenceIdeationIdentifierSchema,
  ReferenceIdeationHistoryResponseSchema,
  ReferenceIdeationResponseSchema,
  type CreateReferenceIdeationRequestDto,
} from '@/lib/types/api/referenceIdeation'
import type {
  ReferenceIdeation,
  ReferenceIdeationArtifactType,
  ReferenceIdeationArtifactUse,
  ReferenceIdeationCreateRequest,
  ReferenceIdeationHistory,
} from '@/lib/types/domain/referenceIdeation'

function jsonHeaders(idempotencyKey?: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
  }
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `reference-ideation-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export interface ReferenceIdeationHistoryRequest {
  limit?: number
  offset?: number
}

function normalizeHistoryNumber(value: number, field: 'limit' | 'offset'): number {
  if (!Number.isInteger(value)) throw new RangeError(`${field} must be an integer`)
  return value
}

export async function createReferenceIdeationWithFetcher(
  fetcher: ApiFetcher,
  request: ReferenceIdeationCreateRequest,
  idempotencyKey = createIdempotencyKey()
): Promise<ReferenceIdeation> {
  const parsedRequest: CreateReferenceIdeationRequestDto = CreateReferenceIdeationRequestSchema.parse(request)
  const response = await fetcher(`${API_ENDPOINTS.referenceIdeation.create}?errorContract=v2`, {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify(parsedRequest),
  })
  await throwServiceResponseError(response, '레퍼런스 아이디어 생성 실패')
  return mapReferenceIdeation(ReferenceIdeationResponseSchema.parse(await response.json()))
}

export async function getReferenceIdeationWithFetcher(
  fetcher: ApiFetcher,
  referenceIdeationId: string
): Promise<ReferenceIdeation> {
  const response = await fetcher(`${API_ENDPOINTS.referenceIdeation.detail(referenceIdeationId)}?errorContract=v2`, { cache: 'no-store' })
  await throwServiceResponseError(response, '레퍼런스 아이디어 조회 실패')
  return mapReferenceIdeation(ReferenceIdeationResponseSchema.parse(await response.json()))
}

export async function recordReferenceIdeationArtifactUseWithFetcher(
  fetcher: ApiFetcher,
  referenceIdeationId: string,
  artifactType: ReferenceIdeationArtifactType,
  idempotencyKey: string
): Promise<ReferenceIdeationArtifactUse> {
  const parsedId = ReferenceIdeationIdentifierSchema.parse(referenceIdeationId)
  const parsedRequest = ReferenceIdeationArtifactUseRequestSchema.parse({ artifactType })
  const parsedKey = ReferenceIdeationArtifactIdempotencyKeySchema.parse(idempotencyKey)
  const response = await fetcher(API_ENDPOINTS.referenceIdeation.artifactUse(parsedId), {
    method: 'POST',
    headers: jsonHeaders(parsedKey),
    body: JSON.stringify(parsedRequest),
  })
  await throwServiceResponseError(response, '레퍼런스 아이디어 자료 사용 실패')
  const result = ReferenceIdeationArtifactUseResponseSchema.parse(await response.json())
  if (result.commonAnalysisId !== parsedId || result.artifactType !== parsedRequest.artifactType) {
    throw new Error('Reference ideation artifact use response does not match the request')
  }
  return mapReferenceIdeationArtifactUse(result)
}

export async function getReferenceIdeationHistoryWithFetcher(
  fetcher: ApiFetcher,
  { limit = 20, offset = 0 }: ReferenceIdeationHistoryRequest = {}
): Promise<ReferenceIdeationHistory> {
  const normalizedLimit = normalizeHistoryNumber(limit, 'limit')
  const normalizedOffset = normalizeHistoryNumber(offset, 'offset')
  const params = new URLSearchParams({
    errorContract: 'v2',
    limit: String(Math.min(100, Math.max(1, normalizedLimit))),
    offset: String(Math.max(0, normalizedOffset)),
  })
  const response = await fetcher(`${API_ENDPOINTS.referenceIdeation.history}?${params.toString()}`)
  await throwServiceResponseError(response, '레퍼런스 아이디어 기록 조회 실패')
  return mapReferenceIdeationHistory(ReferenceIdeationHistoryResponseSchema.parse(await response.json()))
}

export function createReferenceIdeation(
  request: ReferenceIdeationCreateRequest,
  idempotencyKey?: string
): Promise<ReferenceIdeation> {
  return createReferenceIdeationWithFetcher(apiFetch, request, idempotencyKey)
}

export function getReferenceIdeation(referenceIdeationId: string): Promise<ReferenceIdeation> {
  return getReferenceIdeationWithFetcher(apiFetch, referenceIdeationId)
}

/** 이벤트에서 호출하는 API 함수다. use 접두사는 React Compiler가 훅으로 처리하므로 사용하지 않는다. */
export function recordReferenceIdeationArtifactUse(
  referenceIdeationId: string,
  artifactType: ReferenceIdeationArtifactType,
  idempotencyKey: string
): Promise<ReferenceIdeationArtifactUse> {
  return recordReferenceIdeationArtifactUseWithFetcher(apiFetch, referenceIdeationId, artifactType, idempotencyKey)
}

export function getReferenceIdeationHistory(
  request: ReferenceIdeationHistoryRequest = {}
): Promise<ReferenceIdeationHistory> {
  return getReferenceIdeationHistoryWithFetcher(apiFetch, request)
}
