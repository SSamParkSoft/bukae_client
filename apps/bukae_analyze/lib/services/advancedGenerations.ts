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
import type { DirectBenchmarkGenerationRequestDto } from '@/lib/types/api/advancedGeneration'

export function createDirectBenchmarkIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `direct-benchmark-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export async function startDirectBenchmarkGenerationWithFetcher(
  fetcher: ApiFetcher,
  projectId: string,
  request: DirectBenchmarkGenerationRequestDto,
  idempotencyKey: string
): Promise<Generation> {
  try {
    const res = await fetcher(API_ENDPOINTS.projects.generations(projectId), {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(request),
    })
    await throwServiceResponseError(res, '촬영가이드 직접 생성 시작 실패')
    return mapGeneration(GenerationResponseSchema.parse(await res.json()))
  } catch (error) {
    captureAppError(error, {
      flow: 'generation',
      operation: 'start_direct_benchmark_generation',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'generations',
        method: 'POST',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'generations',
        method: 'POST',
        status: getErrorStatus(error) ?? null,
      },
    })
    throw error
  }
}

export async function startDirectBenchmarkGeneration(
  projectId: string,
  request: DirectBenchmarkGenerationRequestDto,
  idempotencyKey: string
): Promise<Generation> {
  return startDirectBenchmarkGenerationWithFetcher(apiFetch, projectId, request, idempotencyKey)
}
