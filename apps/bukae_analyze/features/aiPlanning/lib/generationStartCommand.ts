import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { startGenerationFromCommand } from '@/lib/services/generations'
import { getStoredGenerationRequestId, storeGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
} from '@/lib/storage/referenceTemplateStorage'
import { markWorkflowStepCompleted } from '@/lib/storage/workflowStepCompletionStorage'
import type { FinalizedProject } from './planningWorkflow'

export async function ensureGenerationStarted(params: {
  projectId: string
  finalizedProject: FinalizedProject
  traceId: string
  onGenerationStarted?: () => void
}): Promise<string> {
  const {
    projectId,
    finalizedProject,
    traceId,
    onGenerationStarted,
  } = params
  const storedGenerationRequestId = getStoredGenerationRequestId(
    projectId,
    finalizedProject.briefVersionId
  )
  if (storedGenerationRequestId) return storedGenerationRequestId
  const referenceTemplateDraft = getStoredReferenceTemplateDraft(projectId)
  const referenceTemplate = buildReferenceTemplateGenerationPayload(referenceTemplateDraft)

  const generation = await startGenerationFromCommand(projectId, {
    briefVersionId: finalizedProject.briefVersionId,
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
    finalizedProject.briefVersionId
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
