import { z } from 'zod'
import {
  ProjectHistoryItemSchema,
  ProjectHistorySortSchema,
  ProjectPlatformSchema,
  type ProjectHistorySort,
} from './project'
import {
  CommonReferenceAnalysisStatusSchema,
  CommonSelectedReferenceEmbedSchema,
  CommonThumbnailMosaicSlotSchema,
  ReferenceAnalysisStatusSchema,
  ReferenceFailureSchema,
  ReferencePlatformSchema,
  ReferenceSourceMetadataSummarySchema,
} from './referenceIntelligence'

const ProjectHistoryUnionSchema = z.object({
  itemType: z.literal('PROJECT'),
  itemId: z.string().uuid(),
  status: z.literal('COMPLETED'),
  occurredAt: z.string(),
  project: ProjectHistoryItemSchema.extend({
    memo: z.string().nullable().optional(),
    categoryIds: z.array(z.string().uuid()).optional(),
  }),
  reference: z.null(),
  common: z.null().optional(),
})

const ReferenceHistoryUnionSchema = z.object({
  itemType: z.literal('REFERENCE'),
  itemId: z.string().uuid(),
  status: ReferenceAnalysisStatusSchema,
  occurredAt: z.string(),
  project: z.null(),
  reference: z.object({
    sourceMetadata: ReferenceSourceMetadataSummarySchema.nullable().optional(),
    referenceAnalysisId: z.string().uuid(),
    sourceId: z.string().uuid(),
    title: z.string().nullable(),
    memo: z.string().nullable().optional(),
    sourceUrl: z.string().url().nullable().optional(),
    platform: ReferencePlatformSchema,
    platformVideoId: z.string().min(1),
    status: ReferenceAnalysisStatusSchema,
    failure: ReferenceFailureSchema.nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    categoryIds: z.array(z.string().uuid()),
    thumbnailUrl: z.string().url().nullable().optional(),
  }),
  common: z.null().optional(),
})

const CommonHistoryUnionSchema = z.object({
  itemType: z.literal('COMMON'),
  itemId: z.string().uuid(),
  status: CommonReferenceAnalysisStatusSchema,
  occurredAt: z.string().nullable(),
  project: z.null(),
  reference: z.null(),
  common: z.object({
    commonAnalysisId: z.string().uuid(),
    contractVersion: z.literal('reference-ideation.v1').optional(),
    status: CommonReferenceAnalysisStatusSchema,
    sourceIds: z.array(z.string().uuid()).min(2).max(5),
    referenceAnalysisIds: z.array(z.string().uuid()).min(2).max(5),
    title: z.string().nullable(),
    memo: z.string().nullable().optional(),
    categoryIds: z.array(z.string().uuid()),
    platforms: z.array(ReferencePlatformSchema),
    failure: z.string().nullable(),
    createdAt: z.string().nullable(),
    updatedAt: z.string().nullable(),
    thumbnailMosaic: z.array(CommonThumbnailMosaicSlotSchema).max(5),
    selectedReferences: z.array(CommonSelectedReferenceEmbedSchema).min(2).max(5).nullable().optional(),
  }).strict(),
}).strict()

const HistoryItemSchemaBase = z.discriminatedUnion('itemType', [
  ProjectHistoryUnionSchema,
  ReferenceHistoryUnionSchema,
  CommonHistoryUnionSchema,
])

export const HistoryItemSchema = HistoryItemSchemaBase.superRefine((item, context) => {
  if (item.itemType === 'PROJECT' && item.itemId !== item.project.projectId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['itemId'],
      message: 'Project history identity does not match its nested project',
    })
  }

  if (item.itemType === 'REFERENCE') {
    if (item.itemId !== item.reference.referenceAnalysisId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['itemId'],
        message: 'Reference history identity does not match its nested analysis',
      })
    }
    if (item.status !== item.reference.status) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['status'],
        message: 'Reference history status does not match its nested analysis',
      })
    }
  }

  if (item.itemType === 'COMMON' && item.itemId !== item.common.commonAnalysisId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['itemId'],
      message: 'Common history identity does not match its nested analysis',
    })
  }

  if (item.itemType === 'COMMON' && item.status !== item.common.status) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['status'],
      message: 'Common history status does not match its nested analysis',
    })
  }

  if (item.itemType === 'COMMON' && item.common.selectedReferences) {
    const { selectedReferences, sourceIds } = item.common
    const isActiveIdeation = item.common.contractVersion === 'reference-ideation.v1'
      && (item.status === 'QUEUED' || item.status === 'ANALYZING' || item.status === 'PERSISTING')
    if (item.status !== 'COMPLETED' && !isActiveIdeation) context.addIssue({ code: z.ZodIssueCode.custom, path: ['common', 'selectedReferences'], message: 'Only completed Common or active ideation history items may contain selectedReferences' })
    if (selectedReferences.length !== sourceIds.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['common', 'selectedReferences'], message: 'selectedReferences must match sourceIds cardinality' })
    if (new Set(selectedReferences.map((reference) => reference.sourceId)).size !== selectedReferences.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['common', 'selectedReferences'], message: 'selectedReferences sourceIds must be unique' })
    if (new Set(selectedReferences.map((reference) => reference.referenceAnalysisId)).size !== selectedReferences.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['common', 'selectedReferences'], message: 'selectedReferences referenceAnalysisIds must be unique' })
    selectedReferences.forEach((reference, index) => {
      if (reference.sourceId !== sourceIds[index]) context.addIssue({ code: z.ZodIssueCode.custom, path: ['common', 'selectedReferences', index, 'sourceId'], message: 'selectedReferences must preserve sourceIds order' })
    })
  }
})

export const HistoryPageResponseSchema = z.object({
  items: z.array(HistoryItemSchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative().optional(),
  totalPages: z.number().int().nonnegative().optional(),
  hasPrevious: z.boolean(),
  hasNext: z.boolean(),
})

export const HistoryPlatformSchema = ProjectPlatformSchema
export const HistorySortSchema = ProjectHistorySortSchema

export type HistoryItemDto = z.infer<typeof HistoryItemSchema>
export type ProjectHistoryUnionDto = z.infer<typeof ProjectHistoryUnionSchema>
export type ReferenceHistoryUnionDto = z.infer<typeof ReferenceHistoryUnionSchema>
export type CommonHistoryUnionDto = z.infer<typeof CommonHistoryUnionSchema>
export type HistoryPageResponseDto = z.infer<typeof HistoryPageResponseSchema>
export type HistoryPlatform = z.infer<typeof HistoryPlatformSchema>
export type HistorySort = ProjectHistorySort

export const HistoryItemTypeSchema = z.enum(['PROJECT', 'REFERENCE', 'COMMON'])
export const HistoryVisibilitySchema = z.enum(['VISIBLE', 'HIDDEN'])
export type HistoryItemType = z.infer<typeof HistoryItemTypeSchema>
export type HistoryVisibility = z.infer<typeof HistoryVisibilitySchema>

export interface HistoryMutationItemDto {
  itemType: HistoryItemType
  itemId: string
}

export interface HistoryMutationRequestDto {
  title?: string
  visibility?: HistoryVisibility
  memo?: string
  categoryIds?: string[]
}

export interface HistoryBatchVisibilityRequestDto {
  items: HistoryMutationItemDto[]
  visibility: HistoryVisibility
}

export const CreateCommonHistoryRequestSchema = z.object({
  items: z.array(z.object({
    itemType: z.literal('REFERENCE'),
    itemId: z.string().uuid(),
  }).strict()).min(2).max(5).refine((items) => new Set(items.map((item) => item.itemId)).size === items.length, {
    message: 'Common history items must be unique',
  }),
  title: z.string().max(200).nullable().optional(),
}).strict()

export type CreateCommonHistoryRequestDto = z.infer<typeof CreateCommonHistoryRequestSchema>

export const CommonHistoryErrorSchema = z.object({
  timestamp: z.string(),
  status: z.number().int(),
  code: z.string(),
  error: z.string(),
  message: z.string(),
  path: z.string().optional(),
  traceId: z.string().optional(),
  validationErrors: z.record(z.string(), z.string()).optional(),
}).strict()
