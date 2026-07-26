import { z } from 'zod'

export const ProjectPlatformSchema = z.enum(['INSTAGRAM', 'YOUTUBE', 'TIKTOK'])
export type ProjectPlatform = z.infer<typeof ProjectPlatformSchema>

const ProjectFailureSchema = z.object({
  stage: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  retryable: z.boolean().optional(),
  suggestedAction: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  occurredAt: z.string().nullable().optional(),
  code: z.string().nullable().optional(),
  message: z.string().nullable().optional(),
})

export const ProjectDetailSchema = z.object({
  projectId: z.string().uuid(),
  userId: z.string().uuid().optional(),
  status: z.string(),
  currentStep: z.string().nullable().optional(),
  platformType: ProjectPlatformSchema.nullable().optional(),
  category: z.string().nullable().optional(),
  title: z.string().nullable().optional(),
  benchmarkUrl: z.string().nullable().optional(),
  activeBriefVersionId: z.string().nullable().optional(),
  activeWorkflowId: z.string().nullable().optional(),
  activeRunId: z.string().nullable().optional(),
  activeGenerationRequestId: z.string().nullable().optional(),
  lastErrorCode: z.string().nullable().optional(),
  lastErrorMessage: z.string().nullable().optional(),
  briefStatus: z.string().nullable().optional(),
  generationStatus: z.string().nullable().optional(),
  lastSummary: z.string().nullable().optional(),
  failure: ProjectFailureSchema.nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export type ProjectDetailDto = z.infer<typeof ProjectDetailSchema>

export const BenchmarkSubmissionSchema = z.object({
  projectId: z.string().uuid(),
  benchmarkSubmissionId: z.string().uuid(),
  sourceUrl: z.string(),
  normalizedSourceUrl: z.string().nullable().optional(),
  platformType: z.string().nullable().optional(),
  submissionStatus: z.string(),
  projectStatus: z.string(),
  currentStep: z.string().nullable().optional(),
  submittedAt: z.string(),
})

export type BenchmarkSubmissionDto = z.infer<typeof BenchmarkSubmissionSchema>

export const ProjectHistorySortSchema = z.enum(['NEWEST', 'OLDEST'])
export const RetentionPlanSchema = z.enum(['BETA', 'PRO'])
export const RetentionStatusSchema = z.enum(['ACTIVE', 'LEGACY_EXEMPT'])

export type ProjectHistorySort = z.infer<typeof ProjectHistorySortSchema>

export const ProjectHistoryItemSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().nullable().optional(),
  benchmarkUrl: z.string().nullable().optional(),
  thumbnailUrl: z.string().nullable().optional(),
  mainText: z.string().nullable().optional(),
  durationSeconds: z.number().nullable().optional(),
  generationRequestId: z.string().uuid(),
  generationStatus: z.string().nullable().optional(),
  platformType: ProjectPlatformSchema.nullable(),
  generationCompletedAt: z.string(),
  retentionPlan: RetentionPlanSchema.nullable(),
  expiresAt: z.string().nullable(),
  remainingDays: z.number().int().positive().nullable(),
  retentionStatus: RetentionStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const ProjectHistoryResponseSchema = z.array(ProjectHistoryItemSchema)

export const ProjectHistoryPageResponseSchema = z.object({
  items: z.array(ProjectHistoryItemSchema),
  page: z.number(),
  size: z.number(),
  totalElements: z.number(),
  totalPages: z.number(),
  hasPrevious: z.boolean(),
  hasNext: z.boolean(),
})

export type ProjectHistoryItemDto = z.infer<typeof ProjectHistoryItemSchema>
export type ProjectHistoryPageResponseDto = z.infer<typeof ProjectHistoryPageResponseSchema>
