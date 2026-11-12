import { z } from 'zod'

// Shared public list projection: missing metrics mean unavailable, never zero.
// Java Long counters can exceed JS safe integers; compact display is approximate,
// but a valid server count must not reject the entire history page.
const SourceMetricSchema = z.number().nonnegative().refine(Number.isInteger).nullable().optional()
export const ReferenceSourceMetadataSummarySchema = z.object({
  schemaVersion: z.string().nullable().optional(),
  collectedAt: z.string().nullable().optional(),
  viewCount: SourceMetricSchema,
  likeCount: SourceMetricSchema,
  commentCount: SourceMetricSchema,
  shareCount: SourceMetricSchema,
  saveCount: SourceMetricSchema,
  viewCountSource: z.string().nullable().optional(),
})
export type ReferenceSourceMetadataSummaryDto = z.infer<typeof ReferenceSourceMetadataSummarySchema>

// Detail/status responses gain this snapshot as collection finishes, before
// analysis completes. Keep it optional for pending and older saved analyses.
export const ReferenceSourceMetadataSchema = ReferenceSourceMetadataSummarySchema.extend({
  title: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  publishedAt: z.string().nullable().optional(),
  author: z.object({
    id: z.string().nullable().optional(),
    username: z.string().nullable().optional(),
    displayName: z.string().nullable().optional(),
  }).nullable().optional(),
  hashtags: z.array(z.string()).nullable().optional(),
  comments: z.object({
    selection: z.enum(['LATEST', 'PROVIDER_ORDER']),
    limit: z.number().int().min(0).max(10),
    returnedCount: z.number().int().min(0).max(10),
    items: z.array(z.object({
      id: z.string().nullable().optional(),
      text: z.string(),
      likeCount: SourceMetricSchema,
      replyCount: SourceMetricSchema,
      publishedAt: z.string().nullable().optional(),
      authorUsername: z.string().nullable().optional(),
      textTruncated: z.boolean().nullable().optional(),
    })).max(10),
  }).nullable().optional(),
  truncatedFields: z.array(z.string()).nullable().optional(),
})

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
  'DURATION_CONTRACT_INVALID',
  'PROVIDER_RATE_LIMITED',
  'KOREAN_NARRATIVE_REQUIRED',
  'MODEL_OUTPUT_INVALID',
  'PROVIDER_TEMPORARY_ERROR',
  'SOURCE_UNAVAILABLE',
  'SOURCE_AGE_RESTRICTED',
  'SOURCE_ACCESS_RESTRICTED',
  'ANALYSIS_FAILED',
  'PERSISTENCE_FAILED',
  'CLEANUP_FAILED',
  'EXPIRED',
  'INTERNAL',
])

// Public fixtures use UUID-shaped stable identifiers, including the nil-version
// placeholder form. Keep the structural check strict without imposing a UUID
// version bit that the public contract does not specify.
const IdentifierSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)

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
  integratedInterpretation: z.string().min(1),
  videoEvidence: z.array(z.object({
    referenceAnalysisId: IdentifierSchema,
    frameworkStageId: z.string().min(1),
    startSec: z.number().nonnegative(),
    endSec: z.number().nonnegative(),
    observation: z.string().min(1),
  }).strict().refine((evidence) => evidence.endSec >= evidence.startSec, {
    message: 'video evidence endSec must be greater than or equal to startSec',
  })).min(1),
}).strict().refine((value) => value.endSec > value.startSec, {
  message: 'endSec must be greater than startSec',
})

export const ReferenceAnalysisResultSchema = z.object({
  schemaVersion: z.literal('reference_analysis.v3'),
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
    stage.videoEvidence.forEach((evidence, evidenceIndex) => {
      if (evidence.frameworkStageId !== stage.id) {
        context.addIssue({ code: 'custom', path: ['frameworkStages', stageIndex, 'videoEvidence', evidenceIndex, 'frameworkStageId'], message: 'Video evidence must reference its framework stage' })
      }
      if (evidence.startSec < stage.startSec || evidence.endSec > stage.endSec) {
        context.addIssue({ code: 'custom', path: ['frameworkStages', stageIndex, 'videoEvidence', evidenceIndex], message: 'Video evidence timestamp must fit within its framework stage' })
      }
    })
  })
})

export const ReferenceAnalysisFailureSchema = z.object({
  code: z.enum([...ReferenceFailureSchema.options, 'REFERENCE_DURATION_CONTRACT_INVALID', 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED']),
  message: z.string(),
  retryable: z.boolean(),
}).strict()

export const ReferenceAnalysisResponseSchema = z.object({
  schemaVersion: z.literal('reference-analysis-response.v3'),
  referenceAnalysisId: IdentifierSchema,
  sourceId: IdentifierSchema,
  sourceUrl: z.string().url(),
  platform: ReferencePlatformSchema,
  platformVideoId: z.string().min(1),
  durationSec: z.number().positive().max(180).nullable(),
  title: z.string().nullable(),
  memo: z.string().nullable(),
  // Missing on old backends: absence must not be treated as an empty selection.
  categoryIds: z.array(IdentifierSchema).optional(),
  status: ReferenceAnalysisStatusSchema,
  failure: ReferenceAnalysisFailureSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  result: ReferenceAnalysisResultSchema.nullable(),
  promptAvailable: z.boolean(),
  reportAvailable: z.boolean(),
  sourceMetadata: ReferenceSourceMetadataSchema.nullable().optional(),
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
  if (value.result && value.durationSec !== null) {
    const ranges = [
      ...value.result.transcriptSegments.map((segment) => ({ startSec: segment.startSec, endSec: segment.endSec, label: `transcript ${segment.id}` })),
      ...value.result.scenes.map((scene) => ({ startSec: scene.startSec, endSec: scene.endSec, label: `scene ${scene.id}` })),
      ...value.result.frameworkStages.flatMap((stage) => [
        { startSec: stage.startSec, endSec: stage.endSec, label: `framework ${stage.id}` },
        ...stage.videoEvidence.map((evidence) => ({
          startSec: evidence.startSec,
          endSec: evidence.endSec,
          label: `framework ${stage.id} evidence`,
        })),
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
export const ReferenceArtifactUseResponseSchema = z.object({
  referenceAnalysisId: IdentifierSchema,
  artifactType: ReferenceArtifactTypeSchema,
  allowed: z.literal(true),
}).strict()

export const CommonThumbnailMosaicSlotSchema = z.object({
  sourceId: IdentifierSchema,
  platform: ReferencePlatformSchema,
  thumbnailUrl: z.string().url().nullable(),
}).strict()

export const CommonSelectedReferenceEmbedSchema = z.object({
  sourceId: IdentifierSchema,
  referenceAnalysisId: IdentifierSchema,
  platform: ReferencePlatformSchema,
  platformVideoId: z.string().trim().min(1).nullable(),
  sourceUrl: z.string().url().nullable(),
}).strict()

const CommonEvidenceRefSchema = z.object({
  referenceAnalysisId: IdentifierSchema,
  frameworkStageId: z.string().min(1),
  startSec: z.number(),
  endSec: z.number(),
  observationSha256: z.string().regex(/^[0-9a-f]{64}$/),
}).strict()

const CommonEvidenceSchema = z.object({
  evidenceRef: CommonEvidenceRefSchema,
  observation: z.string().min(1),
}).strict()

const CommonCreativeComponentSchema = z.object({
  evidenceRef: CommonEvidenceRefSchema,
  observation: z.string().min(1),
  structuralRole: z.string().min(1),
}).strict()

const CommonExternalEvidenceSchema = z.object({
  claim: z.string().min(1),
  sourceTitle: z.string().min(1),
  publisher: z.string().min(1),
  url: z.string().url(),
  grounding: z.object({
    evidenceRefs: z.array(CommonEvidenceRefSchema).min(1),
    supportingExcerpt: z.string().min(1),
  }).strict(),
}).strict()

export const CommonReferenceResultSchema = z.object({
  schemaVersion: z.literal('reference-common.v3'),
  sourceIds: z.array(IdentifierSchema).min(2).max(5).refine((ids) => new Set(ids).size === ids.length, {
    message: 'sourceIds must be unique',
  }),
  insights: z.array(z.object({
    title: z.string().min(1),
    concept: z.string().min(1),
    abstraction: z.string().min(1),
    creativeRecombination: z.object({
      intent: z.string().min(1),
      elements: z.array(CommonCreativeComponentSchema).min(1),
      expectedEffect: z.string().min(1),
    }).strict(),
    transfer: z.string().min(1),
    evidence: z.array(CommonEvidenceSchema).min(1),
    externalEvidence: z.array(CommonExternalEvidenceSchema).min(1).nullable().optional(),
  }).strict()).min(3).max(4),
}).strict()

export const CommonReferenceStatusResponseSchema = z.object({
  schemaVersion: z.literal('reference-common-response.v3'),
  commonAnalysisId: IdentifierSchema,
  sourceIds: z.array(IdentifierSchema).min(2).max(5).refine((ids) => new Set(ids).size === ids.length, {
    message: 'sourceIds must be unique',
  }),
  title: z.string().nullable(),
  status: CommonReferenceAnalysisStatusSchema,
  failure: ReferenceAnalysisFailureSchema.nullable(),
  createdAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
  result: CommonReferenceResultSchema.nullable(),
  thumbnailMosaic: z.array(CommonThumbnailMosaicSlotSchema).max(5),
  selectedReferences: z.array(CommonSelectedReferenceEmbedSchema).min(2).max(5).nullable().optional(),
}).strict().superRefine((value, context) => {
  if (value.status === 'COMPLETED' && !value.result) context.addIssue({ code: 'custom', path: ['result'], message: 'COMPLETED responses require result' })
  if (value.status !== 'COMPLETED' && value.result) context.addIssue({ code: 'custom', path: ['result'], message: 'Only COMPLETED responses may contain result' })
  if ((value.status === 'FAILED' || value.status === 'EXPIRED') && !value.failure) context.addIssue({ code: 'custom', path: ['failure'], message: 'Failed responses require failure' })
  if (value.status !== 'FAILED' && value.status !== 'EXPIRED' && value.failure) context.addIssue({ code: 'custom', path: ['failure'], message: 'Non-failed responses cannot contain failure' })
  if (value.selectedReferences === undefined) return
  if (value.status !== 'COMPLETED') {
    if (value.selectedReferences !== null) context.addIssue({ code: 'custom', path: ['selectedReferences'], message: 'Non-completed opt-in responses require selectedReferences to be null' })
    return
  }
  if (value.selectedReferences === null) {
    context.addIssue({ code: 'custom', path: ['selectedReferences'], message: 'Completed opt-in responses require selectedReferences' })
    return
  }
  if (value.selectedReferences.length !== value.sourceIds.length) context.addIssue({ code: 'custom', path: ['selectedReferences'], message: 'selectedReferences must match sourceIds cardinality' })
  if (new Set(value.selectedReferences.map((reference) => reference.sourceId)).size !== value.selectedReferences.length) context.addIssue({ code: 'custom', path: ['selectedReferences'], message: 'selectedReferences sourceIds must be unique' })
  if (new Set(value.selectedReferences.map((reference) => reference.referenceAnalysisId)).size !== value.selectedReferences.length) context.addIssue({ code: 'custom', path: ['selectedReferences'], message: 'selectedReferences referenceAnalysisIds must be unique' })
  value.selectedReferences.forEach((reference, index) => {
    if (reference.sourceId !== value.sourceIds[index]) context.addIssue({ code: 'custom', path: ['selectedReferences', index, 'sourceId'], message: 'selectedReferences must preserve sourceIds order' })
  })
})

export const ReferenceHistoryItemSchema = z.object({
  referenceAnalysisId: IdentifierSchema,
  sourceId: IdentifierSchema,
  title: z.string().nullable(),
  platform: ReferencePlatformSchema,
  platformVideoId: z.string().min(1),
  status: ReferenceAnalysisStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  categoryIds: z.array(IdentifierSchema),
  promptAvailable: z.boolean(),
  reportAvailable: z.boolean(),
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
  categoryId: IdentifierSchema,
  name: z.string(),
  createdAt: z.string(),
})

export type ReferencePlatform = z.infer<typeof ReferencePlatformSchema>
export type ReferenceAnalysisStatus = z.infer<typeof ReferenceAnalysisStatusSchema>
export type ReferenceArtifactType = z.infer<typeof ReferenceArtifactTypeSchema>
export type CommonReferenceAnalysisStatus = z.infer<typeof CommonReferenceAnalysisStatusSchema>
export type ReferenceFailure = z.infer<typeof ReferenceFailureSchema>
export type ReferenceAnalysisFailure = z.infer<typeof ReferenceAnalysisFailureSchema>
export type ReferenceAnalysisResultDto = z.infer<typeof ReferenceAnalysisResultSchema>
export type ReferenceAnalysisStatusResponseDto = z.infer<typeof ReferenceAnalysisResponseSchema>
export type ReferenceArtifactUseResponseDto = z.infer<typeof ReferenceArtifactUseResponseSchema>
export type CommonReferenceResultDto = z.infer<typeof CommonReferenceResultSchema>
export type CommonReferenceStatusResponseDto = z.infer<typeof CommonReferenceStatusResponseSchema>
export type CommonThumbnailMosaicSlotDto = z.infer<typeof CommonThumbnailMosaicSlotSchema>
export type CommonSelectedReferenceEmbedDto = z.infer<typeof CommonSelectedReferenceEmbedSchema>
export type ReferenceHistoryItemDto = z.infer<typeof ReferenceHistoryItemSchema>
export type ReferenceHistoryResponseDto = z.infer<typeof ReferenceHistoryResponseSchema>
export type ReferenceCategoryDto = z.infer<typeof ReferenceCategorySchema>

export interface CreateReferenceAnalysisRequestDto {
  sourceUrl: string
  title?: string | null
  categoryIds?: string[]
  memo?: string | null
}

export interface UseReferenceArtifactRequestDto {
  artifactType: ReferenceArtifactType
}
