import type {
  HistoryItemDto,
  HistoryPageResponseDto,
} from '@/lib/types/api/history'
import type {
  HistoryItem,
  HistoryPage,
  HistoryProjectItem,
  HistoryReferenceItem,
} from '@/lib/types/domain/history'
import { mapCompletedProjectHistoryItem } from './projectHistoryMapper'

function mapHistoryItem(dto: HistoryItemDto): HistoryItem {
  if (dto.itemType === 'PROJECT') {
    const project = mapCompletedProjectHistoryItem(dto.project)
    const item: HistoryProjectItem = {
      ...project,
      itemType: 'PROJECT',
      itemId: dto.itemId,
      status: dto.status,
      occurredAt: dto.occurredAt,
    }
    return item
  }

  const item: HistoryReferenceItem = {
    itemType: 'REFERENCE',
    itemId: dto.itemId,
    status: dto.status,
    occurredAt: dto.occurredAt,
    reference: dto.reference,
    href: `/reference?referenceAnalysisId=${encodeURIComponent(dto.reference.referenceAnalysisId)}`,
  }
  return item
}

export function mapHistoryPage(page: HistoryPageResponseDto): HistoryPage {
  return {
    items: page.items.map(mapHistoryItem),
    page: page.page,
    size: page.size,
    totalElements: page.totalElements,
    totalPages: page.totalPages,
    hasPrevious: page.hasPrevious,
    hasNext: page.hasNext,
  }
}
