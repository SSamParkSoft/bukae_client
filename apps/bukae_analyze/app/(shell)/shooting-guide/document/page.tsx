import type { Metadata } from 'next'
import { noIndexMetadata } from '@/lib/seo'
import { resolveSingleSearchParam } from '@/lib/utils/searchParams'
import { getServerAccessToken } from '@/lib/server/authSession'
import { fetchGenerationBootstrap } from '@/lib/server/generationBootstrap'
import { fetchGenerationArtifactBootstrap } from '@/lib/server/generationArtifactBootstrap'
import { ShootingGuideDocumentClient } from '@/features/shootingGuide/ui/ShootingGuideDocumentClient'
import type { Generation } from '@/lib/types/domain'
import type { GenerationArtifactContent } from '@/lib/services/generationArtifacts'

export const metadata: Metadata = {
  ...noIndexMetadata,
  title: '촬영가이드 문서',
}

export default async function ShootingGuideDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{
    projectId?: string | string[]
    generationRequestId?: string | string[]
  }>
}) {
  const { projectId, generationRequestId } = await searchParams
  const resolvedProjectId = resolveSingleSearchParam(projectId)
  const resolvedGenerationRequestId = resolveSingleSearchParam(generationRequestId)
  const accessToken = await getServerAccessToken()

  let generation: Generation | null = null
  let artifact: GenerationArtifactContent | null = null

  if (accessToken && resolvedProjectId && resolvedGenerationRequestId) {
    generation = await fetchGenerationBootstrap({
      accessToken,
      projectId: resolvedProjectId,
      generationRequestId: resolvedGenerationRequestId,
    }).catch(() => null)

    artifact = await fetchGenerationArtifactBootstrap({
      accessToken,
      projectId: resolvedProjectId,
      generationRequestId: resolvedGenerationRequestId,
      artifactType: 'GUIDE_JSON',
    }).catch(() => null)
  }

  return (
    <ShootingGuideDocumentClient
      generation={generation}
      artifact={artifact}
    />
  )
}
