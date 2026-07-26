import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { startGenerationFromCommand } from '@/lib/services/generations'
import {
  getStoredGenerationRequestId,
  getStoredProjectPlatformType,
  storeGenerationRequestId,
} from '@/lib/storage/generationRequestStorage'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
} from '@/lib/storage/referenceTemplateStorage'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'

export async function ensureGenerationStarted(params: {
  projectId: string
  briefVersionId: string
  traceId: string
  onGenerationStarted?: () => void
}): Promise<string> {
  const {
    projectId,
    briefVersionId,
    traceId,
    onGenerationStarted,
  } = params
  const storedGenerationRequestId = getStoredGenerationRequestId(
    projectId,
    briefVersionId
  )
  if (storedGenerationRequestId) return storedGenerationRequestId
  const referenceTemplateDraft = getStoredReferenceTemplateDraft(projectId)
  const referenceTemplate = buildReferenceTemplateGenerationPayload(referenceTemplateDraft)
  const platformType = getStoredProjectPlatformType(projectId)
  if (!platformType) {
    throw new Error('생성 플랫폼 정보가 없습니다.')
  }

  const generation = await startGenerationFromCommand(projectId, {
    briefVersionId,
    platformType,
    generationMode: 'single',
    variantCount: 1,
    ...(referenceTemplate
      ? {
        selectedCreationMode: 'reference_template',
        referenceTemplate,
      }
      : {}),
  })
  onGenerationStarted?.()

  storeGenerationRequestId(
    projectId,
    generation.generationRequestId,
    briefVersionId
  )
  markWorkflowStepCompleted(projectId, 'generation')
  trackVercelEvent('generation_started', {
    projectId,
    source: 'follow_up_finalize',
    feature: 'generation',
    checkPoint: 'generation_start',
    flow: 'shooting_guide',
    step: 'shooting_guide_generation',
    traceId,
    mode: 'single',
  })

  return generation.generationRequestId
}
