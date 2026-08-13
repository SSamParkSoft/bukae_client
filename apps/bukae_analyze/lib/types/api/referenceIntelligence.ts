import { z } from 'zod'

export const ReferencePlatformSchema = z.enum(['INSTAGRAM', 'YOUTUBE', 'TIKTOK'])
export const ReferenceAnalysisStatusSchema = z.enum([
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
  'COMPLETED',
  'FAILED',
  'EXPIRED',
])
export const CommonReferenceAnalysisStatusSchema = z.enum([
  'QUEUED',
  'ANALYZING',
  'PERSISTING',
  'COMPLETED',
  'FAILED',
  'EXPIRED',
])
export const ReferenceFailureSchema = z.enum([
  'INVALID_INPUT',
  'UNSUPPORTED_PLATFORM',
  'METADATA_UNAVAILABLE',
  'DURATION_EXCEEDED',
  'SOURCE_UNAVAILABLE',
  'ANALYSIS_FAILED',
  'PERSISTENCE_FAILED',
  'CLEANUP_FAILED',
  'EXPIRED',
  'INTERNAL',
])
export const PromptPhaseSchema = z.enum(['PHASE_1', 'PHASE_2', 'PHASE_3', 'PHASE_4', 'PHASE_5'])
export const PromptStatusSchema = z.enum(['QUEUED', 'GENERATING', 'COMPLETED', 'FAILED'])

const QuoteSchema = z.object({ text: z.string().nullable() })
const ImportantMomentSchema = z.object({
  momentId: z.string(),
  startTimeSec: z.number().nonnegative(),
  endTimeSec: z.number().positive(),
  quote: QuoteSchema.nullable(),
  meaning: z.string(),
})
const MetricExplanationSchema = z.object({
  value: z.number(),
  unit: z.string(),
  meaning: z.string(),
})
const FrameworkStepSchema = z.object({
  stepId: z.string(),
  title: z.string(),
  primaryRole: z.string(),
  secondaryRoles: z.array(z.string()),
  summary: z.string(),
  importantMoments: z.array(ImportantMomentSchema),
  techniques: z.object({
    shooting: z.array(z.string()),
    editing: z.array(z.string()),
    captions: z.array(z.string()),
    sound: z.array(z.string()),
  }),
  metricExplanations: z.array(MetricExplanationSchema),
})
const TimelineMomentSchema = z.object({
  momentId: z.string(),
  startTimeSec: z.number().nonnegative(),
  endTimeSec: z.number().positive(),
  summary: z.string(),
  role: z.string(),
})
const StyleProfileSchema = z.object({
  visual: z.array(z.string()),
  editing: z.array(z.string()),
  captions: z.array(z.string()),
  sound: z.array(z.string()),
  delivery: z.array(z.string()),
})
const AnalysisLensSchema = z.object({
  stageKey: z.enum(['HOOK', 'STRUCTURE', 'EDITING', 'MESSAGE', 'PRODUCTION']),
  summary: z.string(),
  evidence: z.array(z.string()).optional(),
})

export const IndividualReferenceResultSchema = z.object({
  schemaVersion: z.literal('reference-individual.v1'),
  referenceAnalysisId: z.string().uuid(),
  sourceId: z.string().uuid(),
  source: z.object({
    originalUrl: z.string().url(),
    platform: ReferencePlatformSchema,
    platformVideoId: z.string().min(1),
    durationSec: z.number().positive().max(180),
  }),
  summary3Lines: z.tuple([z.string(), z.string(), z.string()]),
  timeline: z.array(TimelineMomentSchema),
  frameworkSteps: z.array(FrameworkStepSchema),
  style: StyleProfileSchema,
  lenses: z.array(AnalysisLensSchema),
  generatedAt: z.string(),
})

export const ReferenceAnalysisStatusResponseSchema = z.object({
  schemaVersion: z.literal('reference-individual.v1'),
  referenceAnalysisId: z.string().uuid(),
  sourceId: z.string().uuid(),
  status: ReferenceAnalysisStatusSchema,
  failure: ReferenceFailureSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  result: IndividualReferenceResultSchema.nullable(),
  sourceUrl: z.string().url().optional(),
  title: z.string().nullable().optional(),
})

const FrameworkTreeNodeSchema = z.object({
  stepId: z.string(),
  title: z.string(),
  primaryRole: z.string(),
  secondaryRoles: z.array(z.string()),
  importantMoments: z.array(ImportantMomentSchema),
  children: z.array(z.object({}).passthrough()).optional(),
})
const CommonPatternSchema = z.object({
  patternId: z.string(),
  semanticRole: z.string(),
  sharedMeaning: z.string(),
  techniqueCombinations: z.array(z.string()),
  sourceIds: z.array(z.string().uuid()),
  frequency: z.number().int().positive(),
  effect: z.string(),
  contexts: z.array(z.string()),
})
const AlternativeExpressionSchema = z.object({
  semanticRole: z.string(),
  expression: z.string(),
  difference: z.string(),
  techniques: z.array(z.string()),
  sourceIds: z.array(z.string().uuid()),
})
const SourceSummarySchema = z.object({
  sourceId: z.string().uuid(),
  summary3Lines: z.tuple([z.string(), z.string(), z.string()]),
  frameworkTree: z.array(FrameworkTreeNodeSchema),
})

export const CommonThumbnailMosaicSlotSchema = z.object({
  sourceId: z.string().uuid(),
  platform: ReferencePlatformSchema,
  thumbnailUrl: z.string().url().nullable(),
})

export const CommonReferenceResultSchema = z.object({
  schemaVersion: z.literal('reference-common.v1'),
  commonAnalysisId: z.string().uuid(),
  sourceIds: z.array(z.string().uuid()),
  patterns: z.array(CommonPatternSchema),
  alternatives: z.array(AlternativeExpressionSchema),
  sourceSummaries: z.array(SourceSummarySchema),
  generatedAt: z.string(),
})

export const CommonReferenceStatusResponseSchema = z.object({
  schemaVersion: z.literal('reference-common.v1'),
  commonAnalysisId: z.string().uuid(),
  sourceIds: z.array(z.string().uuid()),
  status: CommonReferenceAnalysisStatusSchema,
  failure: ReferenceFailureSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  result: CommonReferenceResultSchema.nullable(),
  thumbnailMosaic: z.array(CommonThumbnailMosaicSlotSchema).max(5).default([]),
})

export const ReferencePromptResponseSchema = z.object({
  promptId: z.string().uuid(),
  schemaVersion: z.literal('reference-prompt.v1'),
  sourceType: z.enum(['INDIVIDUAL', 'COMMON']),
  sourceId: z.string().uuid(),
  phase: PromptPhaseSchema,
  questionNumber: z.number().int().positive(),
  status: PromptStatusSchema,
  promptText: z.string().nullable(),
  failure: ReferenceFailureSchema.nullable(),
})

export const ReferenceHistoryItemSchema = z.object({
  referenceAnalysisId: z.string().uuid(),
  sourceId: z.string().uuid(),
  title: z.string().nullable(),
  sourceUrl: z.string().url(),
  platform: ReferencePlatformSchema,
  status: ReferenceAnalysisStatusSchema,
  failure: ReferenceFailureSchema.nullable(),
  summary3Lines: z.tuple([z.string(), z.string(), z.string()]).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export const ReferenceHistoryResponseSchema = z.object({
  items: z.array(ReferenceHistoryItemSchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasPrevious: z.boolean(),
  hasNext: z.boolean(),
})

export const ReferenceCategorySchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string(),
  createdAt: z.string(),
})

export type ReferencePlatform = z.infer<typeof ReferencePlatformSchema>
export type ReferenceAnalysisStatus = z.infer<typeof ReferenceAnalysisStatusSchema>
export type CommonReferenceAnalysisStatus = z.infer<typeof CommonReferenceAnalysisStatusSchema>
export type ReferenceFailure = z.infer<typeof ReferenceFailureSchema>
export type PromptPhase = z.infer<typeof PromptPhaseSchema>
export type PromptStatus = z.infer<typeof PromptStatusSchema>
export type IndividualReferenceResultDto = z.infer<typeof IndividualReferenceResultSchema>
export type ReferenceAnalysisStatusResponseDto = z.infer<typeof ReferenceAnalysisStatusResponseSchema>
export type CommonReferenceResultDto = z.infer<typeof CommonReferenceResultSchema>
export type CommonReferenceStatusResponseDto = z.infer<typeof CommonReferenceStatusResponseSchema>
export type CommonThumbnailMosaicSlotDto = z.infer<typeof CommonThumbnailMosaicSlotSchema>
export type ReferencePromptResponseDto = z.infer<typeof ReferencePromptResponseSchema>
export type ReferenceHistoryItemDto = z.infer<typeof ReferenceHistoryItemSchema>
export type ReferenceHistoryResponseDto = z.infer<typeof ReferenceHistoryResponseSchema>
export type ReferenceCategoryDto = z.infer<typeof ReferenceCategorySchema>

export interface CreateReferenceAnalysisRequestDto {
  sourceUrl: string
  title?: string | null
  categoryIds?: string[]
  memo?: string | null
}

export interface CreateCommonReferenceAnalysisRequestDto {
  sourceIds: string[]
  title: string | null
}

export interface CreateReferencePromptRequestDto {
  sourceType: 'INDIVIDUAL' | 'COMMON'
  sourceId: string
  phase: PromptPhase
  questionNumber: number
}
