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
const ReferenceObservationSchema = z.object({
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  role: z.string(),
  intensity: z.enum(['low', 'medium', 'high']),
  choice: z.string(),
  effect: z.string(),
  pattern: z.string(),
  sceneIds: z.array(z.string().min(1)),
}).strict().refine((value) => value.endSec > value.startSec, {
  message: 'endSec must be greater than startSec',
})
const ReferenceStyleObservationsSchema = z.object({
  camera: z.array(ReferenceObservationSchema),
  composition: z.array(ReferenceObservationSchema),
  editing: z.array(ReferenceObservationSchema),
  caption: z.array(ReferenceObservationSchema),
  bgm: z.array(ReferenceObservationSchema),
  soundEffects: z.array(ReferenceObservationSchema),
  emotion: z.array(ReferenceObservationSchema),
}).strict()
const ReferenceTranscriptSegmentSchema = z.object({
  id: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  text: z.string(),
}).strict().refine((value) => value.endSec > value.startSec, {
  message: 'endSec must be greater than startSec',
})
const ReferenceSceneSchema = z.object({
  id: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  subject: z.string(),
  action: z.string(),
  camera: z.string(),
  framing: z.string(),
  composition: z.string(),
  captionSignals: z.array(z.string()),
  audioSignals: z.array(z.string()),
  visibleContent: z.string(),
  narrativeFunction: z.string(),
}).strict().refine((value) => value.endSec > value.startSec, {
  message: 'endSec must be greater than startSec',
})
const ReferenceFrameworkStageSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  role: z.string(),
  contentSummary: z.string(),
  sceneIds: z.array(z.string().min(1)).refine((ids) => new Set(ids).size === ids.length, {
    message: 'sceneIds must be unique',
  }),
  transcriptSegmentIds: z.array(z.string().min(1)).refine((ids) => new Set(ids).size === ids.length, {
    message: 'transcriptSegmentIds must be unique',
  }),
  style: ReferenceStyleObservationsSchema,
}).strict().refine((value) => value.endSec > value.startSec, {
  message: 'endSec must be greater than startSec',
})

export const ReferenceAnalysisResultSchema = z.object({
  schemaVersion: z.literal('reference_analysis.v2'),
  videoSummary: z.object({
    content: z.string().min(1),
    flow: z.string().min(1),
    threeLineSummary: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]),
  }).strict(),
  transcriptSegments: z.array(ReferenceTranscriptSegmentSchema)
    .refine((segments) => new Set(segments.map((segment) => segment.id)).size === segments.length, {
      message: 'transcript segment ids must be unique',
    })
    .refine((segments) => segments.every((segment, index) => index === 0 || segment.startSec >= segments[index - 1]!.startSec), {
    message: 'transcriptSegments must be chronological',
  }),
  scenes: z.array(ReferenceSceneSchema)
    .refine((scenes) => new Set(scenes.map((scene) => scene.id)).size === scenes.length, {
      message: 'scene ids must be unique',
    })
    .refine((scenes) => scenes.every((scene, index) => index === 0 || scene.startSec >= scenes[index - 1]!.startSec), {
      message: 'scenes must be chronological',
    }),
  frameworkStages: z.array(ReferenceFrameworkStageSchema).refine((stages) => new Set(stages.map((stage) => stage.id)).size === stages.length, {
    message: 'framework stage ids must be unique',
  }),
  overallStyle: z.object({
    summary: z.string(),
    visualTone: z.string(),
    editingRhythm: z.string(),
    captionStrategy: z.string(),
    soundStrategy: z.string(),
    emotionalArc: z.string(),
  }).strict(),
  exportPrompt: z.string(),
}).strict().superRefine((value, context) => {
  const transcriptIds = new Set(value.transcriptSegments.map((segment) => segment.id))
  const sceneIds = new Set(value.scenes.map((scene) => scene.id))
  value.frameworkStages.forEach((stage, stageIndex) => {
    stage.sceneIds.forEach((sceneId, sceneIndex) => {
      if (!sceneIds.has(sceneId)) {
        context.addIssue({
          code: 'custom',
          path: ['frameworkStages', stageIndex, 'sceneIds', sceneIndex],
          message: `Framework stage ${stage.id} references an unknown scene`,
        })
      }
    })
    stage.transcriptSegmentIds.forEach((segmentId, segmentIndex) => {
      if (!transcriptIds.has(segmentId)) {
        context.addIssue({
          code: 'custom',
          path: ['frameworkStages', stageIndex, 'transcriptSegmentIds', segmentIndex],
          message: `Framework stage ${stage.id} references an unknown transcript segment`,
        })
      }
    })
  })
})

export const ReferenceAnalysisFailureSchema = z.object({
  code: z.enum(['PROVIDER_RATE_LIMITED', 'SOURCE_UNAVAILABLE', 'REFERENCE_DURATION_CONTRACT_INVALID', 'EXPIRED', 'INTERNAL', 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED']),
  message: z.string(),
  retryable: z.boolean(),
}).strict()

export const ReferenceAnalysisResponseSchema = z.object({
  schemaVersion: z.literal('reference-analysis-response.v2'),
  referenceAnalysisId: z.string().uuid(),
  sourceId: z.string().uuid(),
  sourceUrl: z.string().url(),
  platform: ReferencePlatformSchema,
  platformVideoId: z.string().min(1),
  durationSec: z.number().positive().max(180).nullable(),
  title: z.string().nullable(),
  memo: z.string().nullable(),
  status: ReferenceAnalysisStatusSchema,
  failure: ReferenceAnalysisFailureSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  result: ReferenceAnalysisResultSchema.nullable(),
  promptUnlocked: z.boolean(),
  reportUnlocked: z.boolean(),
}).strict().superRefine((value, context) => {
  if ((value.status === 'QUEUED' || value.status === 'METADATA_PENDING') && value.durationSec !== null) {
    context.addIssue({ code: 'custom', path: ['durationSec'], message: `${value.status} responses require null durationSec` })
  }
  if ((value.status === 'ANALYZING' || value.status === 'PERSISTING' || value.status === 'COMPLETED') && value.durationSec === null) {
    context.addIssue({ code: 'custom', path: ['durationSec'], message: `${value.status} responses require durationSec` })
  }
  if (value.status === 'COMPLETED' && !value.result) {
    context.addIssue({ code: 'custom', path: ['result'], message: 'COMPLETED responses require result' })
  }
  if (value.status !== 'COMPLETED' && value.result) {
    context.addIssue({ code: 'custom', path: ['result'], message: 'Only COMPLETED responses may contain result' })
  }
  if ((value.status === 'FAILED' || value.status === 'EXPIRED') && !value.failure) {
    context.addIssue({ code: 'custom', path: ['failure'], message: 'Failed responses require failure' })
  }
  if (value.status !== 'FAILED' && value.status !== 'EXPIRED' && value.failure) {
    context.addIssue({ code: 'custom', path: ['failure'], message: 'Non-failed responses cannot contain failure' })
  }
  if (value.failure?.code === 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED' && value.failure.retryable) {
    context.addIssue({ code: 'custom', path: ['failure', 'retryable'], message: 'Version-unsupported failures are not retryable' })
  }
  if (value.result && value.durationSec !== null) {
    const ranges = [
      ...value.result.transcriptSegments.map((segment) => ({ startSec: segment.startSec, endSec: segment.endSec, label: `transcript ${segment.id}` })),
      ...value.result.scenes.map((scene) => ({ startSec: scene.startSec, endSec: scene.endSec, label: `scene ${scene.id}` })),
      ...value.result.frameworkStages.flatMap((stage) => [
        { startSec: stage.startSec, endSec: stage.endSec, label: `framework ${stage.id}` },
        ...Object.entries(stage.style).flatMap(([key, observations]) => observations.map((observation) => ({
          startSec: observation.startSec,
          endSec: observation.endSec,
          label: `framework ${stage.id} ${key}`,
        }))),
      ]),
    ]
    ranges.forEach((range) => {
      if (range.startSec < 0 || range.startSec >= range.endSec || range.endSec > value.durationSec!) {
        context.addIssue({ code: 'custom', path: ['result'], message: `${range.label} timestamp must fit within durationSec` })
      }
    })
  }
})

export const ReferenceAnalysisStatusResponseSchema = ReferenceAnalysisResponseSchema

export const ReferenceArtifactTypeSchema = z.enum(['PROMPT', 'REPORT'])
export const ReferenceArtifactUnlockResponseSchema = z.object({
  referenceAnalysisId: z.string().uuid(),
  artifactType: ReferenceArtifactTypeSchema,
  unlocked: z.boolean(),
  chargedNow: z.boolean(),
  chargedCredits: z.number(),
  remainingBalance: z.number(),
  promptUnlocked: z.boolean(),
  reportUnlocked: z.boolean(),
  idempotentReplay: z.boolean(),
}).strict()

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
  platform: ReferencePlatformSchema,
  platformVideoId: z.string().min(1),
  status: ReferenceAnalysisStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  categoryIds: z.array(z.string().uuid()),
}).strict()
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
export type ReferenceArtifactType = z.infer<typeof ReferenceArtifactTypeSchema>
export type CommonReferenceAnalysisStatus = z.infer<typeof CommonReferenceAnalysisStatusSchema>
export type ReferenceFailure = z.infer<typeof ReferenceFailureSchema>
export type ReferenceAnalysisFailure = z.infer<typeof ReferenceAnalysisFailureSchema>
export type PromptPhase = z.infer<typeof PromptPhaseSchema>
export type PromptStatus = z.infer<typeof PromptStatusSchema>
export type ReferenceObservationDto = z.infer<typeof ReferenceObservationSchema>
export type ReferenceAnalysisResultDto = z.infer<typeof ReferenceAnalysisResultSchema>
export type ReferenceAnalysisStatusResponseDto = z.infer<typeof ReferenceAnalysisResponseSchema>
export type ReferenceArtifactUnlockResponseDto = z.infer<typeof ReferenceArtifactUnlockResponseSchema>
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

export interface UnlockReferenceArtifactRequestDto {
  artifactType: ReferenceArtifactType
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
