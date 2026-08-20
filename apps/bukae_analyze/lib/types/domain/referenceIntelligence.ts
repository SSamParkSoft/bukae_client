import type {
  CommonReferenceResultDto,
  CommonThumbnailMosaicSlotDto,
  ReferenceAnalysisFailure,
  ReferenceAnalysisResultDto,
  ReferenceAnalysisStatusResponseDto,
  ReferenceAnalysisStatus,
  ReferenceObservationDto,
  ReferenceCategoryDto,
  ReferenceFailure,
  ReferenceHistoryItemDto,
  ReferencePlatform,
  ReferencePromptResponseDto,
  PromptPhase,
  PromptStatus,
} from '@/lib/types/api/referenceIntelligence'

export type {
  CommonReferenceResultDto,
  ReferenceAnalysisResultDto,
  ReferenceAnalysisStatusResponseDto,
  ReferenceAnalysisStatus,
  ReferenceAnalysisFailure,
  ReferenceFailure,
  ReferencePlatform,
  PromptPhase,
  PromptStatus,
}

export type ReferenceAnalysisResult = ReferenceAnalysisResultDto
export type ReferenceObservation = ReferenceObservationDto
export type ReferenceAnalysis = ReferenceAnalysisStatusResponseDto

export type CommonThumbnailMosaicSlot = CommonThumbnailMosaicSlotDto

export interface ReferenceHistoryItem {
  referenceAnalysisId: string
  sourceId: string
  title: string | null
  platform: ReferencePlatform
  platformVideoId: string
  status: ReferenceAnalysisStatus
  createdAt: string
  updatedAt: string
  categoryIds: string[]
}

export type ReferenceCategory = ReferenceCategoryDto

export interface ReferencePrompt {
  promptId: string
  sourceType: 'INDIVIDUAL' | 'COMMON'
  sourceId: string
  phase: PromptPhase
  questionNumber: number
  status: PromptStatus
  promptText: string | null
  failure: ReferenceFailure | null
}

export function toReferenceHistoryItem(dto: ReferenceHistoryItemDto): ReferenceHistoryItem {
  return {
    referenceAnalysisId: dto.referenceAnalysisId,
    sourceId: dto.sourceId,
    title: dto.title,
    platform: dto.platform,
    platformVideoId: dto.platformVideoId,
    status: dto.status,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    categoryIds: [...dto.categoryIds],
  }
}

export function toReferencePrompt(dto: ReferencePromptResponseDto): ReferencePrompt {
  return {
    promptId: dto.promptId,
    sourceType: dto.sourceType,
    sourceId: dto.sourceId,
    phase: dto.phase,
    questionNumber: dto.questionNumber,
    status: dto.status,
    promptText: dto.promptText,
    failure: dto.failure,
  }
}
