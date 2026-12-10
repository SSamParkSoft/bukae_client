import type {
  HistoryItemDto,
  HistoryPageResponseDto,
} from '@/lib/types/api/history'
import type {
  HistoryItem,
  HistoryPage,
  HistoryProjectItem,
  HistoryReferenceItem,
  HistoryCommonItem,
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
      memo: dto.project.memo ?? null,
      categoryIds: dto.project.categoryIds ?? [],
    }
    return item
  }

  if (dto.itemType === 'COMMON') {
    const hrefQuery = dto.common.contractVersion === 'reference-ideation.v1'
      ? 'referenceIdeationId'
      : 'commonAnalysisId'
    const item: HistoryCommonItem = {
      itemType: 'COMMON',
      itemId: dto.itemId,
      status: dto.status,
      occurredAt: dto.occurredAt,
      common: {
        ...dto.common,
        thumbnailMosaic: dto.common.thumbnailMosaic.map((slot) => ({
          ...slot,
          thumbnailUrl: null,
        })),
        memo: dto.common.memo ?? null,
      },
      href: `/reference?${hrefQuery}=${encodeURIComponent(dto.common.commonAnalysisId)}`,
    }
    return item
  }

  const item: HistoryReferenceItem = {
    itemType: 'REFERENCE',
    itemId: dto.itemId,
    status: dto.status,
    occurredAt: dto.occurredAt,
    reference: {
      ...dto.reference,
      title: dto.reference.title ?? '',
      memo: dto.reference.memo ?? null,
      sourceUrl: dto.reference.sourceUrl ?? null,
      sourceMetadata: dto.reference.sourceMetadata ?? null,
      thumbnailUrl: null,
    },
    href: `/reference?referenceAnalysisId=${encodeURIComponent(dto.reference.referenceAnalysisId)}`,
  }

  return item
}

export function mapHistoryPage(page: HistoryPageResponseDto): HistoryPage {
  return {
    items: page.items.map(mapHistoryItem),
    page: page.page,
    size: page.size,
    ...(page.totalElements !== undefined ? { totalElements: page.totalElements } : {}),
    ...(page.totalPages !== undefined ? { totalPages: page.totalPages } : {}),
    hasPrevious: page.hasPrevious,
    hasNext: page.hasNext,
  }
}
