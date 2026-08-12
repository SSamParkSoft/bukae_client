import type {
  CommonReferenceResultDto,
  CommonThumbnailMosaicSlotDto,
  ReferenceAnalysisStatus,
  ReferenceCategoryDto,
  ReferenceFailure,
  ReferenceHistoryItemDto,
  ReferencePlatform,
  ReferencePromptResponseDto,
  IndividualReferenceResultDto,
  PromptPhase,
  PromptStatus,
} from '@/lib/types/api/referenceIntelligence'

export type {
  CommonReferenceResultDto,
  IndividualReferenceResultDto,
  ReferenceAnalysisStatus,
  ReferenceFailure,
  ReferencePlatform,
  PromptPhase,
  PromptStatus,
}

export type CommonThumbnailMosaicSlot = CommonThumbnailMosaicSlotDto

export interface ReferenceHistoryItem {
  referenceAnalysisId: string
  sourceId: string
  title: string
  sourceUrl: string
  platform: ReferencePlatform
  status: ReferenceAnalysisStatus
  failure: ReferenceFailure | null
  summary3Lines: [string, string, string] | null
  createdAt: string
  updatedAt: string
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
    title: dto.title?.trim() || '제목 없는 레퍼런스',
    sourceUrl: dto.sourceUrl,
    platform: dto.platform,
    status: dto.status,
    failure: dto.failure,
    summary3Lines: dto.summary3Lines,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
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
