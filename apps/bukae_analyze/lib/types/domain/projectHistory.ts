export type ProjectPlatform = 'INSTAGRAM' | 'YOUTUBE' | 'TIKTOK'
export type ProjectHistorySort = 'NEWEST' | 'OLDEST'
export type RetentionPlan = 'BETA' | 'PRO'
export type RetentionStatus = 'ACTIVE' | 'LEGACY_EXEMPT'

export interface CompletedProjectHistoryItem {
  projectId: string
  title: string
  benchmarkUrl: string | null
  thumbnailUrl: string | null
  mainText: string | null
  durationSeconds: number | null
  generationRequestId: string
  generationStatus: string | null
  platformType: ProjectPlatform | null
  platformLabel: string | null
  generationCompletedAt: string
  retentionPlan: RetentionPlan | null
  expiresAt: string | null
  remainingDays: number | null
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
