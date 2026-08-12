import type { ReferenceGuideGenerationStatus } from '@/lib/types/api/referenceGuideGeneration'

export interface ReferenceGuideGeneration {
  referenceAnalysisId: string
  projectId: string
  generationRequestId: string
  status: ReferenceGuideGenerationStatus
  guideArtifact: Record<string, unknown> | null
  scriptArtifact: Record<string, unknown> | null
  failure: {
    code: string | null
    message: string | null
    retryable: boolean
  } | null
  createdAt: Date
  updatedAt: Date
}
