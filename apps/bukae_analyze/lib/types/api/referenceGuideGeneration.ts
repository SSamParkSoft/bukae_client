import { z } from 'zod'

export const REFERENCE_GUIDE_OUTPUT_PROFILE = 'SHOOTING_GUIDE_SCRIPT_V1' as const

export const ReferenceGuideGenerationStatusSchema = z.enum([
  'QUEUED',
  'PREPARING',
  'GENERATING_GUIDE',
  'GENERATING_SCRIPT',
  'REVIEWING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
])

export type ReferenceGuideGenerationStatus = z.infer<typeof ReferenceGuideGenerationStatusSchema>

const GuideArtifactSchema = z.record(z.string(), z.unknown()).nullable()

const GuideFailureSchema = z.object({
  code: z.string().nullable().optional(),
  message: z.string().nullable().optional(),
  retryable: z.boolean().optional(),
}).passthrough().nullable()

export const ReferenceGuideGenerationResponseSchema = z.object({
  referenceAnalysisId: z.string().uuid(),
  projectId: z.string().uuid(),
  generationRequestId: z.string().uuid(),
  status: ReferenceGuideGenerationStatusSchema,
  guideArtifact: GuideArtifactSchema,
  scriptArtifact: GuideArtifactSchema,
  failure: GuideFailureSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
}).passthrough()

export interface ReferenceGuideGenerationRequestDto {
  outputProfile: typeof REFERENCE_GUIDE_OUTPUT_PROFILE
}

export type ReferenceGuideGenerationResponseDto = z.infer<typeof ReferenceGuideGenerationResponseSchema>
