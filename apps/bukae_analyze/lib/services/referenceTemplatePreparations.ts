import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'
import { mapReferenceTemplatePreparation } from './mappers/referenceTemplateMapper'
import { captureAppError, classifyApiError, getErrorStatus } from '@/lib/monitoring/sentry'
import {
  ReferenceTemplatePreparationResponseSchema,
  type ReferenceTemplatePreparationRequestDto,
} from '@/lib/types/api/referenceTemplate'
import type { ReferenceTemplatePreparation } from '@/lib/types/domain'

export async function startReferenceTemplatePreparationWithFetcher(
  fetcher: ApiFetcher,
  projectId: string,
  request: ReferenceTemplatePreparationRequestDto = {}
): Promise<ReferenceTemplatePreparation> {
  try {
    const res = await fetcher(API_ENDPOINTS.projects.referenceTemplatePreparations(projectId), {
      method: 'POST',
      body: JSON.stringify(request),
    })
    await throwServiceResponseError(res, '레퍼런스 템플릿 준비 시작 실패')
    return mapReferenceTemplatePreparation(
      ReferenceTemplatePreparationResponseSchema.parse(await res.json())
    )
  } catch (error) {
    captureAppError(error, {
      flow: 'planning',
      operation: 'start_reference_template_preparation',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'reference_template_preparations',
        method: 'POST',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'reference_template_preparations',
        method: 'POST',
        status: getErrorStatus(error) ?? null,
      },
    })
    throw error
  }
}

export async function getReferenceTemplatePreparationWithFetcher(
  fetcher: ApiFetcher,
  projectId: string,
  preparationId: string
): Promise<ReferenceTemplatePreparation> {
  try {
    const res = await fetcher(API_ENDPOINTS.projects.referenceTemplatePreparation(projectId, preparationId))
    await throwServiceResponseError(res, '레퍼런스 템플릿 준비 상태 조회 실패')
    return mapReferenceTemplatePreparation(
      ReferenceTemplatePreparationResponseSchema.parse(await res.json())
    )
  } catch (error) {
    captureAppError(error, {
      flow: 'planning',
      operation: 'get_reference_template_preparation',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'reference_template_preparations',
        method: 'GET',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'reference_template_preparations',
        method: 'GET',
        status: getErrorStatus(error) ?? null,
      },
    })
    throw error
  }
}

export function startReferenceTemplatePreparation(
  projectId: string,
  request: ReferenceTemplatePreparationRequestDto = {}
): Promise<ReferenceTemplatePreparation> {
  return startReferenceTemplatePreparationWithFetcher(apiFetch, projectId, request)
}

export function getReferenceTemplatePreparation(
  projectId: string,
  preparationId: string
): Promise<ReferenceTemplatePreparation> {
  return getReferenceTemplatePreparationWithFetcher(apiFetch, projectId, preparationId)
}
