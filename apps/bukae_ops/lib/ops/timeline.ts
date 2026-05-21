import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { getOpsEventUserEmail } from './eventMetadata'
import { getSentryRowCorrelationFields } from './sentryMetadata'
import type { OpsEventRow, SentryEventRow } from './types'

type TimelineSource = 'ops' | 'vercel' | 'sentry'
type TimelineTone = 'neutral' | 'good' | 'warn' | 'bad'

interface VercelAnalyticsEventRow {
  id: string
  event_type: string | null
  event_name: string | null
  occurred_at: string
  path: string | null
  route: string | null
  session_id: string | null
  device_id: string | null
  app_project_id: string | null
  user_email: string | null
  action_id: string | null
  raw_payload: Record<string, unknown>
  received_at: string
}

export interface OpsTimelineItem {
  id: string
  source: TimelineSource
  tone: TimelineTone
  occurredAt: string
  occurredAtLabel: string
  title: string
  description: string
  projectId: string | null
  userEmail: string | null
  path: string | null
  actionId: string | null
  href: string | null
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

function getKSTDateStart(daysAgo: number): string {
  const kstOffset = 9 * 60 * 60 * 1000
  const kstNow = Date.now() + kstOffset
  const kstMidnight = Math.floor(kstNow / (24 * 60 * 60 * 1000)) * (24 * 60 * 60 * 1000)
  return new Date(kstMidnight - kstOffset - daysAgo * 24 * 60 * 60 * 1000).toISOString()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function parseJsonRecord(value: unknown): Record<string, unknown> | null {
  if (isRecord(value)) return value
  if (typeof value !== 'string') return null

  try {
    const parsed = JSON.parse(value)
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

function getVercelEventData(row: VercelAnalyticsEventRow): Record<string, unknown> {
  return parseJsonRecord(row.raw_payload.eventData)
    ?? parseJsonRecord(row.raw_payload.properties)
    ?? parseJsonRecord(row.raw_payload.metadata)
    ?? {}
}

function getVercelProjectId(row: VercelAnalyticsEventRow): string | null {
  const eventData = getVercelEventData(row)
  return row.app_project_id ?? getString(eventData.projectId) ?? getString(eventData.appProjectId)
}

function getVercelActionId(row: VercelAnalyticsEventRow): string | null {
  const eventData = getVercelEventData(row)
  return row.action_id ?? getString(eventData.actionId) ?? getString(eventData.traceId)
}

function getVercelUserEmail(row: VercelAnalyticsEventRow): string | null {
  const eventData = getVercelEventData(row)
  return row.user_email ?? getString(eventData.userEmail)
}

function getVercelDescription(row: VercelAnalyticsEventRow): string {
  const eventData = getVercelEventData(row)
  const feature = getString(eventData.feature)
  const checkPoint = getString(eventData.checkPoint)
  const status = getString(eventData.opsStatus) ?? getString(eventData.status)

  return [row.path, feature, checkPoint, status].filter(Boolean).join(' · ') || '-'
}

function getOpsTone(row: OpsEventRow): TimelineTone {
  if (row.status === 'failed' || row.status === 'blocked' || row.event_name.endsWith('_failed')) return 'bad'
  if (row.status === 'succeeded' || row.event_name.endsWith('_completed')) return 'good'
  if (row.status === 'abandoned') return 'warn'
  return 'neutral'
}

function getSentryTone(row: SentryEventRow): TimelineTone {
  if (row.level === 'fatal' || row.level === 'error') return 'bad'
  if (row.level === 'warning') return 'warn'
  return 'neutral'
}

function toOpsTimelineItem(row: OpsEventRow): OpsTimelineItem {
  const actionId = getString(row.metadata.actionId) ?? getString(row.metadata.traceId)

  return {
    id: `ops:${row.id}`,
    source: 'ops',
    tone: getOpsTone(row),
    occurredAt: row.created_at,
    occurredAtLabel: formatDateTime(row.created_at),
    title: row.event_name,
    description: [row.status, getString(row.metadata.feature), getString(row.metadata.checkPoint)].filter(Boolean).join(' · ') || '-',
    projectId: row.project_id,
    userEmail: getOpsEventUserEmail(row),
    path: getString(row.metadata.page),
    actionId,
    href: `/events/${row.id}`,
  }
}

function toVercelTimelineItem(row: VercelAnalyticsEventRow): OpsTimelineItem {
  return {
    id: `vercel:${row.id}`,
    source: 'vercel',
    tone: row.event_name?.endsWith('_failed') || row.event_name?.includes('slow') ? 'warn' : 'neutral',
    occurredAt: row.received_at,
    occurredAtLabel: formatDateTime(row.received_at),
    title: row.event_name ?? row.event_type ?? 'pageview',
    description: getVercelDescription(row),
    projectId: getVercelProjectId(row),
    userEmail: getVercelUserEmail(row),
    path: row.path,
    actionId: getVercelActionId(row),
    href: null,
  }
}

function toSentryTimelineItem(row: SentryEventRow): OpsTimelineItem {
  const correlation = getSentryRowCorrelationFields(row)

  return {
    id: `sentry:${row.id}`,
    source: 'sentry',
    tone: getSentryTone(row),
    occurredAt: row.received_at,
    occurredAtLabel: formatDateTime(row.received_at),
    title: row.title ?? row.event_id ?? row.issue_id ?? 'Sentry event',
    description: [row.level, correlation.feature, correlation.checkPoint].filter(Boolean).join(' · ') || '-',
    projectId: correlation.projectId,
    userEmail: correlation.userEmail,
    path: correlation.path,
    actionId: correlation.actionId ?? correlation.traceId,
    href: row.issue_id ? `/sentry/${encodeURIComponent(row.issue_id)}/events/${row.id}` : null,
  }
}

async function getRecentVercelAnalyticsRows(): Promise<VercelAnalyticsEventRow[]> {
  const projectId = process.env.BUKAE_ANALYZE_VERCEL_PROJECT_ID
  if (!projectId) return []

  const { data, error } = await getSupabaseAdminClient()
    .from('vercel_analytics_events')
    .select('*')
    .eq('vercel_project_id', projectId)
    .gte('received_at', getKSTDateStart(7))
    .order('received_at', { ascending: false })
    .limit(1000)

  if (error) throw error

  return (data ?? []) as VercelAnalyticsEventRow[]
}

async function getRecentOpsRows(): Promise<OpsEventRow[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from('ops_events')
    .select('*')
    .gte('created_at', getKSTDateStart(7))
    .order('created_at', { ascending: false })
    .limit(1000)

  if (error) throw error

  return (data ?? []) as OpsEventRow[]
}

async function getRecentSentryRows(): Promise<SentryEventRow[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from('sentry_events')
    .select('*')
    .gte('received_at', getKSTDateStart(7))
    .order('received_at', { ascending: false })
    .limit(1000)

  if (error) throw error

  return (data ?? []) as SentryEventRow[]
}

function sortTimeline(items: OpsTimelineItem[]): OpsTimelineItem[] {
  return items.sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
}

export async function getProjectTimeline(projectId: string): Promise<OpsTimelineItem[]> {
  const [opsRows, vercelRows, sentryRows] = await Promise.all([
    getRecentOpsRows(),
    getRecentVercelAnalyticsRows(),
    getRecentSentryRows(),
  ])
  const projectOpsRows = opsRows.filter((row) => row.project_id === projectId)
  const projectVercelRows = vercelRows.filter((row) => getVercelProjectId(row) === projectId)
  const actionIds = new Set(
    [
      ...projectOpsRows.map((row) => getString(row.metadata.actionId) ?? getString(row.metadata.traceId)),
      ...projectVercelRows.map(getVercelActionId),
    ].filter(Boolean)
  )
  const userEmails = new Set(
    [
      ...projectOpsRows.map(getOpsEventUserEmail),
      ...projectVercelRows.map(getVercelUserEmail),
    ].filter(Boolean)
  )

  return sortTimeline([
    ...projectOpsRows.map(toOpsTimelineItem),
    ...projectVercelRows.map(toVercelTimelineItem),
    ...sentryRows
      .filter((row) => {
        const correlation = getSentryRowCorrelationFields(row)
        return correlation.projectId === projectId ||
          Boolean((correlation.actionId || correlation.traceId) && actionIds.has(correlation.actionId ?? correlation.traceId)) ||
          Boolean(correlation.userEmail && userEmails.has(correlation.userEmail))
      })
      .map(toSentryTimelineItem),
  ]).slice(0, 120)
}

export async function getSentryIssueTimeline(events: SentryEventRow[]): Promise<OpsTimelineItem[]> {
  const contexts = events.map(getSentryRowCorrelationFields)
  const projectIds = new Set(contexts.map((context) => context.projectId).filter(Boolean))
  const actionIds = new Set(
    contexts
      .flatMap((context) => [context.actionId, context.traceId])
      .filter(Boolean)
  )
  const userEmails = new Set(contexts.map((context) => context.userEmail).filter(Boolean))

  const [opsRows, vercelRows] = await Promise.all([
    getRecentOpsRows(),
    getRecentVercelAnalyticsRows(),
  ])

  return sortTimeline([
    ...events.map(toSentryTimelineItem),
    ...opsRows
      .filter((row) => (
        Boolean(row.project_id && projectIds.has(row.project_id)) ||
        Boolean((getString(row.metadata.actionId) || getString(row.metadata.traceId)) && actionIds.has(getString(row.metadata.actionId) ?? getString(row.metadata.traceId))) ||
        Boolean(getOpsEventUserEmail(row) && userEmails.has(getOpsEventUserEmail(row)))
      ))
      .map(toOpsTimelineItem),
    ...vercelRows
      .filter((row) => (
        Boolean(getVercelProjectId(row) && projectIds.has(getVercelProjectId(row))) ||
        Boolean(getVercelActionId(row) && actionIds.has(getVercelActionId(row))) ||
        Boolean(getVercelUserEmail(row) && userEmails.has(getVercelUserEmail(row)))
      ))
      .map(toVercelTimelineItem),
  ]).slice(0, 120)
}
