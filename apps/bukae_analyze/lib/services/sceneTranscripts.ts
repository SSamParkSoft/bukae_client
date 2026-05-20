import { apiFetch } from './apiClient'
import { API_ENDPOINTS } from './endpoints'
import { SceneTranscriptsResponseSchema } from '@/lib/types/api/sceneTranscripts'
import { mapSceneTranscripts } from './mappers'
import type { SceneTranscriptsResult } from '@/lib/types/domain'

export async function getSceneTranscripts(projectId: string): Promise<SceneTranscriptsResult> {
  const res = await apiFetch(API_ENDPOINTS.projects.sceneTranscripts(projectId))

  if (!res.ok) {
    const error = new Error(`씬 자막 조회 실패 (HTTP ${res.status})`) as Error & { status: number }
    error.status = res.status
    throw error
  }

  const json: unknown = await res.json()
  const parsed = SceneTranscriptsResponseSchema.parse(json)
  return mapSceneTranscripts(parsed)
}
