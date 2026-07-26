import type { ProjectHistoryItemDto, ProjectHistoryPageResponseDto } from '@/lib/types/api/project'
import type {
  CompletedProjectHistoryItem,
  CompletedProjectHistoryPage,
} from '@/lib/types/domain/projectHistory'

const PLATFORM_LABELS = {
  INSTAGRAM: 'Instagram',
  YOUTUBE: 'YouTube Shorts',
  TIKTOK: 'TikTok',
} as const

export function mapCompletedProjectHistoryItem(
  dto: ProjectHistoryItemDto
): CompletedProjectHistoryItem {
  return {
    projectId: dto.projectId,
    title: dto.title?.trim() || '제목 없는 프로젝트',
    benchmarkUrl: dto.benchmarkUrl ?? null,
    thumbnailUrl: dto.thumbnailUrl ?? null,
    mainText: dto.mainText?.trim() || dto.title?.trim() || '제목 없는 프로젝트',
    durationSeconds: dto.durationSeconds ?? null,
    generationRequestId: dto.generationRequestId,
    generationStatus: dto.generationStatus ?? null,
    platformType: dto.platformType,
    platformLabel: dto.platformType ? PLATFORM_LABELS[dto.platformType] : null,
    generationCompletedAt: dto.generationCompletedAt,
    retentionPlan: dto.retentionPlan,
    expiresAt: dto.expiresAt,
    remainingDays: dto.remainingDays,
    retentionStatus: dto.retentionStatus,
    href: `/shooting-guide?projectId=${dto.projectId}&generationRequestId=${dto.generationRequestId}&mode=history`,
    readOnly: true,
    updatedAt: dto.updatedAt,
  }
}

export function mapCompletedProjectHistory(
  items: ProjectHistoryItemDto[]
): CompletedProjectHistoryItem[] {
  return items.map(mapCompletedProjectHistoryItem)
}

export function mapCompletedProjectHistoryPage(
  page: ProjectHistoryPageResponseDto
): CompletedProjectHistoryPage {
  return {
    items: mapCompletedProjectHistory(page.items),
    page: page.page,
    size: page.size,
    totalElements: page.totalElements,
    totalPages: page.totalPages,
    hasPrevious: page.hasPrevious,
    hasNext: page.hasNext,
  }
}
