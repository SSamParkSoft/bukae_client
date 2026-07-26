import type { ProjectPlatform } from '@/lib/types/domain/projectHistory'
import { getProjectPollingState } from './projects'
import {
  getStoredProjectPlatformType,
  storeProjectPlatformType,
} from '@/lib/storage/generationRequestStorage'

export async function resolveProjectPlatformType(projectId: string): Promise<ProjectPlatform> {
  const cachedPlatformType = getStoredProjectPlatformType(projectId)
  if (cachedPlatformType) return cachedPlatformType

  const project = await getProjectPollingState(projectId)
  storeProjectPlatformType(projectId, project.platformType)
  if (!project.platformType) {
    throw new Error('생성 플랫폼 정보가 없습니다.')
  }

  return project.platformType
}
