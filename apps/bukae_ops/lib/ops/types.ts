export const OPS_EVENT_NAMES = [
  'analysis_started',
  'analysis_completed',
  'analysis_failed',
  'planning_completed',
  'generation_started',
  'generation_completed',
  'generation_failed',
  'mobile_access_blocked',
  'mobile_access_abandoned',
  'mobile_url_share_clicked',
  'mobile_url_share_failed',
  'mobile_handoff_pc_opened',
] as const

export type OpsEventName = typeof OPS_EVENT_NAMES[number]

export interface OpsEventRow {
  id: string
  event_name: string
  project_id: string | null
  source: string | null
  status: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface SentryEventRow {
  id: string
  issue_id: string | null
  event_id: string | null
  level: string | null
  title: string | null
  culprit: string | null
  environment: string | null
  release: string | null
  web_url: string | null
  project_id: string | null
  user_email: string | null
  trace_id: string | null
  action_id: string | null
  feature: string | null
  check_point: string | null
  path: string | null
  metadata: Record<string, unknown>
  received_at: string
}

export interface CreateOpsEventInput {
  eventName: string
  projectId?: string | null
  source?: string | null
  status?: string | null
  metadata?: Record<string, unknown>
}
