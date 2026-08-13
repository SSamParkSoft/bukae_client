import type {
  CommonReferenceResultDto,
  CommonThumbnailMosaicSlotDto,
  ReferenceAnalysisFailure,
  ReferenceAnalysisResultDto,
  ReferenceAnalysisStatusResponseDto,
  ReferenceAnalysisStatus,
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
export type ReferenceAnalysis = ReferenceAnalysisStatusResponseDto

export type CommonThumbnailMosaicSlot = CommonThumbnailMosaicSlotDto

export interface ReferenceHistoryItem {
  referenceAnalysisId: string
  sourceId: string
  title: string
  sourceUrl: string
  platform: ReferencePlatform
  platformVideoId: string
  status: ReferenceAnalysisStatus
  memo: string | null
  failure: ReferenceAnalysisFailure | null
  result: ReferenceAnalysisResult | null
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
    platformVideoId: dto.platformVideoId,
    platform: dto.platform,
    status: dto.status,
    failure: dto.failure,
    memo: dto.memo,
    result: dto.result,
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
