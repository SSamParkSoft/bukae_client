export type ProjectPlatform = 'INSTAGRAM' | 'YOUTUBE' | 'TIKTOK'
export type ProjectHistorySort = 'NEWEST' | 'OLDEST'
export type RetentionPlan = 'BETA' | 'PRO'
export type RetentionStatus = 'ACTIVE'

export interface CompletedProjectHistoryItem {
  projectId: string
  title: string
  benchmarkUrl: string | null
  thumbnailUrl: string | null
  mainText: string
  durationSeconds: number | null
  generationRequestId: string
  generationStatus: string | null
  platformType: ProjectPlatform
  platformLabel: string
  analysisCompletedAt: string
  retentionPlan: RetentionPlan
  expiresAt: string
  remainingDays: number
  retentionStatus: RetentionStatus
  href: string
  readOnly: true
  updatedAt: string
}

export interface CompletedProjectHistoryPage {
  items: CompletedProjectHistoryItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}
