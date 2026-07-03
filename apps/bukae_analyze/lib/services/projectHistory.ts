import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import {
  ProjectHistoryPageResponseSchema,
  type ProjectHistoryPageResponseDto,
} from '@/lib/types/api/project'

interface ProjectHistoryRequest {
  page?: number
  size?: number
}

export async function getProjectHistory({
  page = 0,
  size = 5,
}: ProjectHistoryRequest = {}): Promise<ProjectHistoryPageResponseDto> {
  const params = new URLSearchParams({
    page: String(Math.max(0, page)),
    size: String(Math.max(1, size)),
  })
  const res = await apiFetch(`${API_ENDPOINTS.projects.history}?${params.toString()}`)
  await throwServiceResponseError(res, '완료 프로젝트 조회 실패')
  return ProjectHistoryPageResponseSchema.parse(await res.json())
}
