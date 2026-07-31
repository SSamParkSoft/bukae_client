import type { HistoryPlatform, HistorySort } from '@/lib/types/api/history'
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
    platform: ReferencePlatform
    platformVideoId: string
    status: ReferenceAnalysisStatus
    failure: ReferenceFailure | null
    createdAt: string
    updatedAt: string
    categoryIds: string[]
  }
  href: string
}

export type HistoryItem = HistoryProjectItem | HistoryReferenceItem

export interface HistoryPage {
  items: HistoryItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}
