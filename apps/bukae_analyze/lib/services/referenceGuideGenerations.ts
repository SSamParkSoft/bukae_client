import { apiFetch } from './apiClient'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'
import { throwServiceResponseError } from './apiError'
import { mapReferenceGuideGeneration } from './mappers'
import {
  ReferenceGuideGenerationResponseSchema,
} from '@/lib/types/api/referenceGuideGeneration'
import type { ReferenceGuideGeneration } from '@/lib/types/domain/referenceGuideGeneration'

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
