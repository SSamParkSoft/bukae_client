import { apiFetch } from './apiClient'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'
import { throwServiceResponseError } from './apiError'
import { mapReferenceGuideGeneration } from './mappers'
import {
  REFERENCE_GUIDE_OUTPUT_PROFILE,
  ReferenceGuideGenerationResponseSchema,
  type ReferenceGuideGenerationRequestDto,
} from '@/lib/types/api/referenceGuideGeneration'
import type { ReferenceGuideGeneration } from '@/lib/types/domain/referenceGuideGeneration'

export function createReferenceGuideIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `reference-guide-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function requestHeaders(idempotencyKey: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'Idempotency-Key': idempotencyKey,
  }
}

export async function startReferenceGuideGenerationWithFetcher(
  fetcher: ApiFetcher,
  referenceAnalysisId: string,
  request: ReferenceGuideGenerationRequestDto,
  idempotencyKey: string,
): Promise<ReferenceGuideGeneration> {
  const response = await fetcher(API_ENDPOINTS.referenceIntelligence.guideGenerations(referenceAnalysisId), {
    method: 'POST',
    headers: requestHeaders(idempotencyKey),
    body: JSON.stringify(request),
  })
  await throwServiceResponseError(response, '촬영가이드 생성 시작 실패')
  return mapReferenceGuideGeneration(
    ReferenceGuideGenerationResponseSchema.parse(await response.json()),
  )
}

export function startReferenceGuideGeneration(
  referenceAnalysisId: string,
  idempotencyKey = createReferenceGuideIdempotencyKey(),
): Promise<ReferenceGuideGeneration> {
  return startReferenceGuideGenerationWithFetcher(
    apiFetch,
    referenceAnalysisId,
    { outputProfile: REFERENCE_GUIDE_OUTPUT_PROFILE },
    idempotencyKey,
  )
}

export async function getReferenceGuideGenerationWithFetcher(
  fetcher: ApiFetcher,
  referenceAnalysisId: string,
  generationRequestId: string,
): Promise<ReferenceGuideGeneration> {
  const response = await fetcher(API_ENDPOINTS.referenceIntelligence.guideGeneration(referenceAnalysisId, generationRequestId))
  await throwServiceResponseError(response, '촬영가이드 생성 상태 조회 실패')
  return mapReferenceGuideGeneration(
    ReferenceGuideGenerationResponseSchema.parse(await response.json()),
  )
}

export function getReferenceGuideGeneration(
  referenceAnalysisId: string,
  generationRequestId: string,
): Promise<ReferenceGuideGeneration> {
  return getReferenceGuideGenerationWithFetcher(apiFetch, referenceAnalysisId, generationRequestId)
}
