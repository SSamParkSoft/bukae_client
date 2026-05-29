import 'server-only'

import { createServerApiFetcher } from '@/lib/server/apiClient'
import {
  getGenerationArtifactContentWithFetcher,
  type GenerationArtifactContent,
} from '@/lib/services/generationArtifacts'

export async function fetchGenerationArtifactBootstrap(params: {
  accessToken: string
  projectId: string
  generationRequestId: string
  artifactType: string
}): Promise<GenerationArtifactContent> {
  const { accessToken, projectId, generationRequestId, artifactType } = params
  const fetcher = createServerApiFetcher(accessToken)

  return getGenerationArtifactContentWithFetcher(
    fetcher,
    projectId,
    generationRequestId,
    artifactType
  )
}
