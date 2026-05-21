import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import type { CreateOpsEventInput, OpsEventRow, SentryEventRow } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function normalizeMetadata(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {}
}

export async function createOpsEvent(input: CreateOpsEventInput) {
  const { error } = await getSupabaseAdminClient()
    .from('ops_events')
    .insert({
      event_name: input.eventName,
      project_id: input.projectId ?? null,
      source: input.source ?? null,
      status: input.status ?? null,
      metadata: input.metadata ?? {},
    })

  if (error) throw error
}

export async function createSentryEvent(input: {
  issueId?: string | null
  eventId?: string | null
  level?: string | null
  title?: string | null
  culprit?: string | null
  environment?: string | null
  release?: string | null
  webUrl?: string | null
  projectId?: string | null
  userEmail?: string | null
  traceId?: string | null
  actionId?: string | null
  feature?: string | null
  checkPoint?: string | null
  path?: string | null
  metadata?: Record<string, unknown>
}) {
  const { error } = await getSupabaseAdminClient()
    .from('sentry_events')
    .insert({
      issue_id: input.issueId ?? null,
      event_id: input.eventId ?? null,
      level: input.level ?? null,
      title: input.title ?? null,
      culprit: input.culprit ?? null,
      environment: input.environment ?? null,
      release: input.release ?? null,
      web_url: input.webUrl ?? null,
      project_id: input.projectId ?? null,
      user_email: input.userEmail ?? null,
      trace_id: input.traceId ?? null,
      action_id: input.actionId ?? null,
      feature: input.feature ?? null,
      check_point: input.checkPoint ?? null,
      path: input.path ?? null,
      metadata: input.metadata ?? {},
    })

  if (error) throw error
}

export interface OpsDashboardData {
  counts: Record<string, number>
  recentEvents: OpsEventRow[]
  recentFailures: OpsEventRow[]
  recentSentryEvents: SentryEventRow[]
  dashboardEvents: OpsEventRow[]
}

interface OpsDashboardDataOptions {
  includeAllEvents?: boolean
}

function getKSTDateStart(daysAgo: number): string {
  const KST_OFFSET = 9 * 60 * 60 * 1000
  const kstNow = Date.now() + KST_OFFSET
  const kstMidnight = Math.floor(kstNow / (24 * 60 * 60 * 1000)) * (24 * 60 * 60 * 1000)
  return new Date(kstMidnight - KST_OFFSET - daysAgo * 24 * 60 * 60 * 1000).toISOString()
}

async function getOpsEventsForDashboard(
  includeAllEvents: boolean,
  since: string
): Promise<OpsEventRow[]> {
  const supabase = getSupabaseAdminClient()
  const pageSize = 1000
  const events: OpsEventRow[] = []

  for (let page = 0; page < 50; page += 1) {
    const from = page * pageSize
    const to = from + pageSize - 1
    let query = supabase
      .from('ops_events')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)

    if (!includeAllEvents) {
      query = query.gte('created_at', since)
    }

    const { data, error } = await query
    if (error) throw error

    const rows = (data ?? []) as OpsEventRow[]
    events.push(...rows)

    if (rows.length < pageSize) break
  }

  return events
}

export async function getOpsDashboardData(options: OpsDashboardDataOptions = {}): Promise<OpsDashboardData> {
  const supabase = getSupabaseAdminClient()
  const today = getKSTDateStart(0)
  const since = getKSTDateStart(7)

  const [recentEvents, sentryResult] = await Promise.all([
    getOpsEventsForDashboard(Boolean(options.includeAllEvents), since),
    supabase
      .from('sentry_events')
      .select('*')
      .gte('received_at', since)
      .order('received_at', { ascending: false })
      .limit(100),
  ])

  if (sentryResult.error) throw sentryResult.error

  const recentSentryEvents = (sentryResult.data ?? []) as SentryEventRow[]
  const todayEvents = recentEvents.filter((event) => event.created_at >= today)
  const counts = todayEvents.reduce<Record<string, number>>((acc, event) => {
    acc[event.event_name] = (acc[event.event_name] ?? 0) + 1
    return acc
  }, {})
  const recentFailures = recentEvents
    .filter((event) => event.event_name.endsWith('_failed') || event.status === 'failed')
    .slice(0, 20)

  return {
    counts,
    recentEvents: recentEvents.slice(0, 20),
    recentFailures,
    recentSentryEvents,
    dashboardEvents: recentEvents,
  }
}

export async function getOpsEventById(eventId: string): Promise<OpsEventRow | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from('ops_events')
    .select('*')
    .eq('id', eventId)
    .maybeSingle()

  if (error) throw error

  return data as OpsEventRow | null
}

export async function getOpsEventsByProjectId(projectId: string): Promise<OpsEventRow[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from('ops_events')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) throw error

  return (data ?? []) as OpsEventRow[]
}

export async function getSentryEventsByIssueId(issueId: string): Promise<SentryEventRow[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from('sentry_events')
    .select('*')
    .eq('issue_id', issueId)
    .order('received_at', { ascending: false })
    .limit(100)

  if (error) throw error

  return (data ?? []) as SentryEventRow[]
}

export async function getSentryEventById(eventId: string): Promise<SentryEventRow | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from('sentry_events')
    .select('*')
    .eq('id', eventId)
    .maybeSingle()

  if (error) throw error

  return data as SentryEventRow | null
}
