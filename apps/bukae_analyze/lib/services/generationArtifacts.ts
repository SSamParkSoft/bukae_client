import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import type { ApiFetcher } from './apiFetchCore'
import { API_ENDPOINTS } from './endpoints'

export interface GenerationArtifactContent {
  artifactType: string
  contentType: string
  text: string
}

export async function getGenerationArtifactContentWithFetcher(
  fetcher: ApiFetcher,
  projectId: string,
  generationRequestId: string,
  artifactType: string
): Promise<GenerationArtifactContent> {
  const res = await fetcher(API_ENDPOINTS.projects.generationArtifact(
    projectId,
    generationRequestId,
    artifactType
  ))
  await throwServiceResponseError(res, '생성 결과 문서 조회 실패')

  return {
    artifactType,
    contentType: res.headers.get('content-type') ?? 'text/plain',
    text: await res.text(),
  }
}

export function getGenerationArtifactContent(
  projectId: string,
  generationRequestId: string,
  artifactType: string
): Promise<GenerationArtifactContent> {
  return getGenerationArtifactContentWithFetcher(
    apiFetch,
    projectId,
    generationRequestId,
    artifactType
  )
}
