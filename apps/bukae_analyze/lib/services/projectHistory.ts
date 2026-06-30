import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import {
  ProjectHistoryResponseSchema,
  type ProjectHistoryItemDto,
} from '@/lib/types/api/project'

export async function getProjectHistory(): Promise<ProjectHistoryItemDto[]> {
  const res = await apiFetch(API_ENDPOINTS.projects.history)
  await throwServiceResponseError(res, '완료 프로젝트 조회 실패')
  return ProjectHistoryResponseSchema.parse(await res.json())
}
