import type { ReferenceSourceMetadataSummary } from './referenceIntelligence'
import type { HistoryPlatform, HistorySort, CommonHistoryUnionDto } from '@/lib/types/api/history'
import type {
  ReferenceAnalysisStatus,
  ReferenceFailure,
  ReferencePlatform,
} from '@/lib/types/api/referenceIntelligence'
import type { CompletedProjectHistoryItem } from './projectHistory'

export type { HistoryPlatform, HistorySort }

export interface HistoryProjectItem extends CompletedProjectHistoryItem {
  itemType: 'PROJECT'
  itemId: string
  status: 'COMPLETED'
  occurredAt: string
  memo: string | null
  categoryIds: string[]
}

export interface HistoryReferenceItem {
  itemType: 'REFERENCE'
  itemId: string
  status: ReferenceAnalysisStatus
  occurredAt: string
  reference: {
    referenceAnalysisId: string
    sourceId: string
    title: string
    memo: string | null
    sourceUrl: string | null
    platform: ReferencePlatform
    platformVideoId: string
    status: ReferenceAnalysisStatus
    failure: ReferenceFailure | null
    createdAt: string
    updatedAt: string
    categoryIds: string[]
    sourceMetadata?: ReferenceSourceMetadataSummary | null
    thumbnailUrl: string | null
  }
  href: string
}

export interface HistoryCommonItem {
  itemType: 'COMMON'
  itemId: string
  status: ReferenceAnalysisStatus
  occurredAt: string | null
  common: CommonHistoryUnionDto['common'] & { memo: string | null }
  href: string
}

export type HistoryItem = HistoryProjectItem | HistoryReferenceItem | HistoryCommonItem

export interface HistoryPage {
  items: HistoryItem[]
  page: number
  size: number
  totalElements?: number
  totalPages?: number
  hasPrevious: boolean
  hasNext: boolean
}
