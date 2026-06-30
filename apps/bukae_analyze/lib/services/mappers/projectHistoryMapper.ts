import type { ProjectHistoryItemDto } from '@/lib/types/api/project'

export interface CompletedProjectHistoryItem {
  projectId: string
  title: string
  benchmarkUrl: string | null
  thumbnailUrl: string | null
  mainText: string
  durationSeconds: number | null
  generationRequestId: string
  generationStatus: string | null
  href: string
  readOnly: true
  updatedAt: string
}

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
