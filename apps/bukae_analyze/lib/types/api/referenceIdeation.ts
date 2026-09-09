import { z } from 'zod'

const IdentifierSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
const NonEmptyTextSchema = z.string().min(1).refine((value) => value.trim().length > 0)

export const ReferenceIdeationIdentifierSchema = IdentifierSchema
export const ReferenceIdeationArtifactTypeSchema = z.enum(['PROMPT', 'REPORT'])
export const ReferenceIdeationArtifactIdempotencyKeySchema = z.string().trim().min(1).max(128)

export const ReferenceIdeationArtifactUnlockRequestSchema = z.object({
  artifactType: ReferenceIdeationArtifactTypeSchema,
}).strict()

export const ReferenceIdeationArtifactUnlockResponseSchema = z.object({
  referenceIdeationId: IdentifierSchema,
  artifactType: ReferenceIdeationArtifactTypeSchema,
  unlocked: z.literal(true),
  chargedNow: z.boolean(),
  chargedCredits: z.number().int().min(0),
  remainingBalance: z.number().int().min(0),
  promptUnlocked: z.boolean(),
  reportUnlocked: z.boolean(),
  idempotentReplay: z.boolean(),
}).strict().superRefine((value, context) => {
  const field = value.artifactType === 'PROMPT' ? 'promptUnlocked' : 'reportUnlocked'
  if (!value[field]) {
    context.addIssue({ code: 'custom', path: [field], message: 'Requested artifact must be unlocked' })
  }
})

export type ReferenceIdeationArtifactUnlockResponseDto = z.infer<typeof ReferenceIdeationArtifactUnlockResponseSchema>

export const ReferenceIdeationStatusSchema = z.enum([
  'QUEUED',
  'ANALYZING',
  'PERSISTING',
  'COMPLETED',
  'FAILED',
  'EXPIRED',
])

const ReferenceIdeationSourceSelectionSchema = z.object({
  sourceId: IdentifierSchema,
  referenceAnalysisId: IdentifierSchema,
}).strict()

export const CreateReferenceIdeationRequestSchema = z.object({
  sources: z.tuple([
    ReferenceIdeationSourceSelectionSchema,
    ReferenceIdeationSourceSelectionSchema,
  ]).superRefine((sources, context) => {
    if (sources[0].sourceId === sources[1].sourceId) {
      context.addIssue({
        code: 'custom',
        path: [1, 'sourceId'],
        message: 'sourceId values must be unique',
      })
    }
  }),
}).strict()

export type CreateReferenceIdeationRequestDto = z.infer<typeof CreateReferenceIdeationRequestSchema>
export type ReferenceIdeationSourceSelectionDto = z.infer<typeof ReferenceIdeationSourceSelectionSchema>

const ReferenceIdeationSourceSchema = z.object({
  sourceId: IdentifierSchema,
  referenceAnalysisId: IdentifierSchema,
  platform: z.string().nullable(),
  platformVideoId: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  thumbnailUrl: z.string().nullable(),
}).strict()

const TopicStyleTransferIdeaSchema = z.object({
  type: z.literal('TOPIC_STYLE_TRANSFER'),
  topicSourceId: IdentifierSchema,
  styleSourceId: IdentifierSchema,
  title: NonEmptyTextSchema,
  direction: NonEmptyTextSchema,
  explanation: NonEmptyTextSchema,
  productionExample: NonEmptyTextSchema,
  hookExample: NonEmptyTextSchema,
  derivationSummary: NonEmptyTextSchema,
}).strict()

const FrameworkApplicationIdeaSchema = z.object({
  type: z.literal('FRAMEWORK_APPLICATION'),
  title: NonEmptyTextSchema,
  direction: NonEmptyTextSchema,
  frameworkExplanation: NonEmptyTextSchema,
  sourceApplications: z.object({
    a: NonEmptyTextSchema,
    b: NonEmptyTextSchema,
  }).strict(),
  expansionExplanation: NonEmptyTextSchema,
  expansionExample: NonEmptyTextSchema,
  contentExample: z.object({
    title: NonEmptyTextSchema,
    developmentExplanation: NonEmptyTextSchema,
  }).strict(),
  derivationSummary: NonEmptyTextSchema,
}).strict()

const FormatCreationIdeaSchema = z.object({
  type: z.literal('FORMAT_CREATION'),
  title: NonEmptyTextSchema,
  direction: NonEmptyTextSchema,
  sourcePrincipleExplanation: NonEmptyTextSchema,
  newFormatExplanation: NonEmptyTextSchema,
  applicationExamples: z.tuple([
    NonEmptyTextSchema,
    NonEmptyTextSchema,
    NonEmptyTextSchema,
    NonEmptyTextSchema,
  ]),
  sharedDevelopmentExplanation: NonEmptyTextSchema,
  hookExample: NonEmptyTextSchema,
  derivationSummary: NonEmptyTextSchema,
}).strict()

export const ReferenceIdeationResultSchema = z.object({
  schemaVersion: z.literal('reference-ideation.v1'),
  ideas: z.tuple([
    TopicStyleTransferIdeaSchema,
    TopicStyleTransferIdeaSchema,
    FrameworkApplicationIdeaSchema,
    FormatCreationIdeaSchema,
  ]),
}).strict()

export const ReferenceIdeationFailureSchema = z.object({
  code: z.string(),
  message: z.string(),
  retryable: z.boolean(),
}).strict()

export const ReferenceIdeationResponseSchema = z.object({
  schemaVersion: z.literal('reference-ideation-response.v1'),
  referenceIdeationId: IdentifierSchema,
  sourceIds: z.tuple([IdentifierSchema, IdentifierSchema]).superRefine((sourceIds, context) => {
    if (sourceIds[0] === sourceIds[1]) {
      context.addIssue({
        code: 'custom',
        path: [1],
        message: 'sourceIds must be unique',
      })
    }
  }),
  sources: z.tuple([ReferenceIdeationSourceSchema, ReferenceIdeationSourceSchema]),
  status: ReferenceIdeationStatusSchema,
  promptUnlocked: z.boolean().default(false),
  reportUnlocked: z.boolean().default(false),
  failure: ReferenceIdeationFailureSchema.nullable(),
  result: ReferenceIdeationResultSchema.nullable(),
  createdAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
}).strict().superRefine((value, context) => {
  if ((value.status === 'COMPLETED') !== (value.result !== null)) {
    context.addIssue({
      code: 'custom',
      path: ['result'],
      message: 'Only completed ideations must contain a result',
    })
  }
  value.sources.forEach((source, index) => {
    if (source.sourceId !== value.sourceIds[index]) {
      context.addIssue({
        code: 'custom',
        path: ['sources', index, 'sourceId'],
        message: 'sources must preserve sourceIds order',
      })
    }
  })

  if (!value.result) return

  const [firstIdea, secondIdea] = value.result.ideas
  const expectedRoles = [
    [value.sourceIds[0], value.sourceIds[1]],
    [value.sourceIds[1], value.sourceIds[0]],
  ] as const
  if (firstIdea.topicSourceId !== expectedRoles[0][0] || firstIdea.styleSourceId !== expectedRoles[0][1]) {
    context.addIssue({
      code: 'custom',
      path: ['result', 'ideas', 0],
      message: 'first transfer idea must use sourceIds in topic/style order',
    })
  }
  if (secondIdea.topicSourceId !== expectedRoles[1][0] || secondIdea.styleSourceId !== expectedRoles[1][1]) {
    context.addIssue({
      code: 'custom',
      path: ['result', 'ideas', 1],
      message: 'second transfer idea must use sourceIds in topic/style order',
    })
  }
})

export type ReferenceIdeationResponseDto = z.infer<typeof ReferenceIdeationResponseSchema>
export type ReferenceIdeationResultDto = z.infer<typeof ReferenceIdeationResultSchema>
export type ReferenceIdeationFailureDto = z.infer<typeof ReferenceIdeationFailureSchema>

export const ReferenceIdeationHistoryResponseSchema = z.object({
  schemaVersion: z.literal('reference-ideation-history.v1'),
  items: z.array(ReferenceIdeationResponseSchema),
  limit: z.number().int().min(1).max(100),
  offset: z.number().int().min(0),
  hasMore: z.boolean(),
}).strict()

export type ReferenceIdeationHistoryResponseDto = z.infer<typeof ReferenceIdeationHistoryResponseSchema>

export const ReferenceIdeationErrorSchema = z.object({
  timestamp: z.string(),
  status: z.number().int(),
  code: z.string(),
  error: z.string(),
  message: z.string(),
  path: z.string().optional(),
  traceId: z.string().optional(),
  validationErrors: z.record(z.string(), z.string()).optional(),
}).strict()
