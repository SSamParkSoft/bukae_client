import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import {
  getNestedRecord,
  getString,
  pickNumber,
  pickString,
  pickTimestamp,
  type JsonRecord,
} from '@/lib/vercel/drains'

function getEventData(record: JsonRecord): JsonRecord {
  return getNestedRecord(record, ['eventData', 'properties', 'metadata']) ?? {}
}

function getCommonFields(record: JsonRecord) {
  const eventData = getEventData(record)

  return {
    schema: pickString(record, ['schema']),
    vercel_project_id: pickString(record, ['projectId', 'vercelProjectId']) ?? '',
    owner_id: pickString(record, ['ownerId']),
    occurred_at: pickTimestamp(record, ['timestamp', 'time', 'createdAt']) ?? new Date().toISOString(),
    origin: pickString(record, ['origin']),
    path: pickString(record, ['path', 'pathname', 'urlPath']),
    route: pickString(record, ['route', 'routePattern']),
    country: pickString(record, ['country']),
    region: pickString(record, ['region']),
    city: pickString(record, ['city']),
    device_type: pickString(record, ['deviceType', 'device']),
    browser_name: pickString(record, ['browserName', 'browser']),
    browser_version: pickString(record, ['browserVersion']),
    os_name: pickString(record, ['osName', 'os']),
    session_id: pickString(record, ['sessionId']) ?? pickString(eventData, ['sessionId']),
    device_id: pickString(record, ['deviceId']),
    vercel_environment: pickString(record, ['vercelEnvironment', 'environment']),
    vercel_url: pickString(record, ['vercelUrl']),
    deployment_id: pickString(record, ['deploymentId']),
    app_project_id: pickString(eventData, ['projectId', 'appProjectId']),
    user_email: pickString(eventData, ['userEmail']),
    action_id: pickString(eventData, ['actionId', 'traceId']),
    raw_payload: record,
  }
}

export async function createVercelAnalyticsEvents(records: JsonRecord[]) {
  if (!records.length) return 0

  const rows = records
    .map((record) => ({
      ...getCommonFields(record),
      event_type: pickString(record, ['type', 'eventType']),
      event_name: pickString(record, ['eventName', 'name']),
      referrer: pickString(record, ['referrer', 'referer']),
    }))
    .filter((row) => row.vercel_project_id)

  if (!rows.length) return 0

  const { error } = await getSupabaseAdminClient()
    .from('vercel_analytics_events')
    .insert(rows)

  if (error) throw error

  return rows.length
}

export async function createVercelSpeedMetrics(records: JsonRecord[]) {
  if (!records.length) return 0

  const rows = records.flatMap((record) => {
    const commonFields = getCommonFields(record)
    const value = pickNumber(record, ['value'])
    const metricType = pickString(record, ['metricType', 'name'])

    if (value === null || !metricType || !commonFields.vercel_project_id) {
      return []
    }

    return [{
      ...commonFields,
      metric_type: metricType,
      value,
    }]
  })

  if (!rows.length) return 0

  const { error } = await getSupabaseAdminClient()
    .from('vercel_speed_metrics')
    .insert(rows)

  if (error) throw error

  return rows.length
}

export interface VercelDrainIngestionSummary {
  analyticsEventsToday: number
  speedMetricsToday: number
}

export async function getVercelDrainIngestionSummary(): Promise<VercelDrainIngestionSummary> {
  const projectId = getString(process.env.BUKAE_ANALYZE_VERCEL_PROJECT_ID)
  if (!projectId) {
    return {
      analyticsEventsToday: 0,
      speedMetricsToday: 0,
    }
  }

  const since = new Date()
  since.setUTCHours(0, 0, 0, 0)

  const [analyticsResult, speedResult] = await Promise.all([
    getSupabaseAdminClient()
      .from('vercel_analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('vercel_project_id', projectId)
      .gte('received_at', since.toISOString()),
    getSupabaseAdminClient()
      .from('vercel_speed_metrics')
      .select('id', { count: 'exact', head: true })
      .eq('vercel_project_id', projectId)
      .gte('received_at', since.toISOString()),
  ])

  if (analyticsResult.error) throw analyticsResult.error
  if (speedResult.error) throw speedResult.error

  return {
    analyticsEventsToday: analyticsResult.count ?? 0,
    speedMetricsToday: speedResult.count ?? 0,
  }
}
