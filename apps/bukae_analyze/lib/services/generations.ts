import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'
import { mapGeneration } from './mappers'
import { captureAppError, classifyApiError, getErrorStatus } from '@/lib/monitoring/sentry'
import {
  GenerationResponseSchema,
} from '@/lib/types/api/generation'
import type { Generation } from '@/lib/types/domain'

export async function getGenerationWithFetcher(
  fetcher: ApiFetcher,
  projectId: string,
  generationRequestId: string
): Promise<Generation> {
  try {
    const res = await fetcher(API_ENDPOINTS.projects.generation(projectId, generationRequestId))
    await throwServiceResponseError(res, '촬영가이드 생성 상태 조회 실패')
    return mapGeneration(GenerationResponseSchema.parse(await res.json()))
  } catch (error) {
    captureAppError(error, {
      flow: 'shooting_guide',
      operation: 'get_generation',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'generations',
        method: 'GET',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'generations',
        method: 'GET',
        status: getErrorStatus(error) ?? null,
      },
    })
    throw error
  }
}

export async function getGeneration(
  projectId: string,
  generationRequestId: string
): Promise<Generation> {
  return getGenerationWithFetcher(apiFetch, projectId, generationRequestId)
}
