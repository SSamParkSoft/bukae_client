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
  ReferenceSourceMetadataSummaryDto,
} from '@/lib/types/api/referenceIntelligence'

export type {
  CommonReferenceResultDto,
  ReferenceAnalysisResultDto,
  ReferenceAnalysisStatusResponseDto,
  ReferenceAnalysisStatus,
  ReferenceAnalysisFailure,
  ReferenceFailure,
  ReferencePlatform,
}

export type ReferenceAnalysisResult = ReferenceAnalysisResultDto
export type ReferenceAnalysis = ReferenceAnalysisStatusResponseDto

export type CommonReferencePreviewSource = Pick<CommonThumbnailMosaicSlotDto, 'sourceId' | 'platform'>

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

export type ReferenceSourceMetadataSummary = ReferenceSourceMetadataSummaryDto
