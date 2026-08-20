import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import {
  CommonReferenceResultSchema,
  CommonReferenceStatusResponseSchema,
  ReferenceAnalysisResultSchema,
  ReferenceAnalysisStatusResponseSchema,
  ReferenceArtifactUnlockResponseSchema,
  ReferenceCategorySchema,
  ReferenceHistoryResponseSchema,
  ReferencePromptResponseSchema,
  type CreateCommonReferenceAnalysisRequestDto,
  type CreateReferenceAnalysisRequestDto,
  type CreateReferencePromptRequestDto,
  type ReferenceHistoryResponseDto,
  type ReferencePromptResponseDto,
  type ReferenceAnalysisStatusResponseDto,
  type CommonReferenceStatusResponseDto,
  type CommonReferenceResultDto,
  type ReferenceAnalysisResultDto,
  type ReferenceCategoryDto,
  type ReferenceAnalysisStatus,
  type ReferenceArtifactType,
  type ReferenceArtifactUnlockResponseDto,
  type UnlockReferenceArtifactRequestDto,
} from '@/lib/types/api/referenceIntelligence'

function jsonHeaders(idempotencyKey?: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
  }
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `reference-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function createReferenceAnalysis(
  request: CreateReferenceAnalysisRequestDto,
  idempotencyKey = createIdempotencyKey()
): Promise<ReferenceAnalysisStatusResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.analyses, {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '레퍼런스 분석 요청 실패')
  return ReferenceAnalysisStatusResponseSchema.parse(await response.json())
}

export async function getReferenceAnalysis(
  referenceAnalysisId: string
): Promise<ReferenceAnalysisStatusResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.analysis(referenceAnalysisId), { cache: 'no-store' })
  await throwServiceResponseError(response, '레퍼런스 분석 상태 조회 실패')
  return ReferenceAnalysisStatusResponseSchema.parse(await response.json())
}

export async function getReferenceAnalysisResult(
  referenceAnalysisId: string
): Promise<ReferenceAnalysisResultDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.result(referenceAnalysisId))
  await throwServiceResponseError(response, '레퍼런스 분석 결과 조회 실패')
  return ReferenceAnalysisResultSchema.parse(await response.json())
}

export async function unlockReferenceArtifact(
  referenceAnalysisId: string,
  artifactType: ReferenceArtifactType,
  idempotencyKey = createIdempotencyKey()
): Promise<ReferenceArtifactUnlockResponseDto> {
  const request: UnlockReferenceArtifactRequestDto = { artifactType }
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.unlockArtifact(referenceAnalysisId), {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '레퍼런스 결과 사용 권한 요청 실패')
  return ReferenceArtifactUnlockResponseSchema.parse(await response.json())
}

export async function getReferenceHistory({
  page = 0,
  size = 20,
  status,
  sort = 'CREATED_AT_DESC',
  categoryId,
}: {
  page?: number
  size?: number
  status?: ReferenceAnalysisStatus
  sort?: 'CREATED_AT_ASC' | 'CREATED_AT_DESC'
  categoryId?: string
} = {}): Promise<ReferenceHistoryResponseDto> {
  const params = new URLSearchParams({
    page: String(Math.max(0, page)),
    size: String(Math.min(20, Math.max(1, size))),
    sort,
  })
  if (status) params.set('status', status)
  if (categoryId) params.set('categoryId', categoryId)
  const response = await apiFetch(`${API_ENDPOINTS.referenceIntelligence.history}?${params}`)
  await throwServiceResponseError(response, '레퍼런스 기록 조회 실패')
  return ReferenceHistoryResponseSchema.parse(await response.json())
}

export async function createCommonReferenceAnalysis(
  request: CreateCommonReferenceAnalysisRequestDto,
  idempotencyKey = createIdempotencyKey()
): Promise<CommonReferenceStatusResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.common, {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '비교 분석 요청 실패')
  return CommonReferenceStatusResponseSchema.parse(await response.json())
}

export async function getCommonReferenceAnalysis(commonAnalysisId: string): Promise<CommonReferenceStatusResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.commonAnalysis(commonAnalysisId))
  await throwServiceResponseError(response, '비교 분석 결과 조회 실패')
  return CommonReferenceStatusResponseSchema.parse(await response.json())
}

export async function getHistoryCommonAnalysis(commonAnalysisId: string): Promise<CommonReferenceStatusResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.historyCommonItem(commonAnalysisId))
  await throwServiceResponseError(response, '공통 분석 결과 조회 실패')
  return CommonReferenceStatusResponseSchema.parse(await response.json())
}

export async function createReferencePrompt(
  request: CreateReferencePromptRequestDto,
  idempotencyKey = createIdempotencyKey()
): Promise<ReferencePromptResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.prompts, {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '프롬프트 생성 실패')
  return ReferencePromptResponseSchema.parse(await response.json())
}

export async function getReferencePrompt(promptId: string): Promise<ReferencePromptResponseDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.prompt(promptId))
  await throwServiceResponseError(response, '프롬프트 조회 실패')
  return ReferencePromptResponseSchema.parse(await response.json())
}

export async function getReferenceCategories(): Promise<ReferenceCategoryDto[]> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.categories)
  await throwServiceResponseError(response, '레퍼런스 카테고리 조회 실패')
  const data: unknown = await response.json()
  const items = Array.isArray(data) ? data : (data as { items?: unknown }).items
  return ReferenceCategorySchema.array().parse(items ?? [])
}

export async function createReferenceCategory(name: string): Promise<ReferenceCategoryDto> {
  const response = await apiFetch(API_ENDPOINTS.referenceIntelligence.categories, {
    method: 'POST',
    headers: jsonHeaders(createIdempotencyKey()),
    body: JSON.stringify({ name: name.trim() }),
  })
  await throwServiceResponseError(response, '레퍼런스 카테고리 생성 실패')
  return ReferenceCategorySchema.parse(await response.json())
}

export function parseCommonReferenceResult(value: unknown): CommonReferenceResultDto {
  return CommonReferenceResultSchema.parse(value)
}
