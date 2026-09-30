import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'
import { captureAppError, classifyApiError, getErrorStatus } from '@/lib/monitoring/sentry'
import {
  mapProjectPollingState,
} from './mappers'
import {
  ProjectDetailSchema,
} from '@/lib/types/api/project'
import type {
  ProjectPollingState,
} from '@/lib/types/domain'

export async function getProjectPollingStateWithFetcher(
  fetcher: ApiFetcher,
  projectId: string
): Promise<ProjectPollingState> {
  try {
    const res = await fetcher(API_ENDPOINTS.projects.detail(projectId))
    await throwServiceResponseError(res, '프로젝트 상태 조회 실패')
    return mapProjectPollingState(ProjectDetailSchema.parse(await res.json()))
  } catch (error) {
    captureAppError(error, {
      flow: 'analysis',
      operation: 'get_project_polling_state',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'projects',
        method: 'GET',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'projects',
        method: 'GET',
        status: getErrorStatus(error) ?? null,
      },
    })
    throw error
  }
}

export async function getProjectPollingState(
  projectId: string
): Promise<ProjectPollingState> {
  return getProjectPollingStateWithFetcher(apiFetch, projectId)
}
