import { z } from 'zod'
import {
  ProjectHistoryItemSchema,
  ProjectHistorySortSchema,
  ProjectPlatformSchema,
  type ProjectHistorySort,
} from './project'
import {
  ReferenceAnalysisStatusSchema,
  ReferenceFailureSchema,
  ReferencePlatformSchema,
} from './referenceIntelligence'

const ProjectHistoryUnionSchema = z.object({
  itemType: z.literal('PROJECT'),
  itemId: z.string().uuid(),
  status: z.literal('COMPLETED'),
  occurredAt: z.string(),
  project: ProjectHistoryItemSchema,
  reference: z.null(),
})

const ReferenceHistoryUnionSchema = z.object({
  itemType: z.literal('REFERENCE'),
  itemId: z.string().uuid(),
  status: ReferenceAnalysisStatusSchema,
  occurredAt: z.string(),
  project: z.null(),
  reference: z.object({
    referenceAnalysisId: z.string().uuid(),
    sourceId: z.string().uuid(),
    title: z.string(),
    platform: ReferencePlatformSchema,
    platformVideoId: z.string().min(1),
    status: ReferenceAnalysisStatusSchema,
    failure: ReferenceFailureSchema.nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    categoryIds: z.array(z.string().uuid()),
  }),
})

const HistoryItemSchemaBase = z.discriminatedUnion('itemType', [
  ProjectHistoryUnionSchema,
  ReferenceHistoryUnionSchema,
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
})

export const HistoryPageResponseSchema = z.object({
  items: z.array(HistoryItemSchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasPrevious: z.boolean(),
  hasNext: z.boolean(),
})

export const HistoryPlatformSchema = ProjectPlatformSchema
export const HistorySortSchema = ProjectHistorySortSchema

export type HistoryItemDto = z.infer<typeof HistoryItemSchema>
export type ProjectHistoryUnionDto = z.infer<typeof ProjectHistoryUnionSchema>
export type ReferenceHistoryUnionDto = z.infer<typeof ReferenceHistoryUnionSchema>
export type HistoryPageResponseDto = z.infer<typeof HistoryPageResponseSchema>
export type HistoryPlatform = z.infer<typeof HistoryPlatformSchema>
export type HistorySort = ProjectHistorySort
