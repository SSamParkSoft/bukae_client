import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { noIndexMetadata } from '@/lib/seo'
import { resolveSingleSearchParam } from '@/lib/utils/searchParams'
import { getServerAccessToken } from '@/lib/server/authSession'
import { fetchGenerationBootstrap } from '@/lib/server/generationBootstrap'
import { fetchGenerationArtifactBootstrap } from '@/lib/server/generationArtifactBootstrap'
import { resolveAppError } from '@/lib/errors/appError'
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
    try {
      generation = await fetchGenerationBootstrap({
        accessToken,
        projectId: resolvedProjectId,
        generationRequestId: resolvedGenerationRequestId,
      })
    } catch (error) {
      if (resolveAppError(error, 'generation_bootstrap').kind === 'project_expired') {
        redirect('/projects?notice=project-expired')
      }
    }

    try {
      artifact = await fetchGenerationArtifactBootstrap({
        accessToken,
        projectId: resolvedProjectId,
        generationRequestId: resolvedGenerationRequestId,
        artifactType: 'SCRIPT_MD',
      })
    } catch (error) {
      if (resolveAppError(error, 'generation_bootstrap').kind === 'project_expired') {
        redirect('/projects?notice=project-expired')
      }
    }
  }

  return (
    <ShootingGuideDocumentClient
      generation={generation}
      artifact={artifact}
    />
  )
}
