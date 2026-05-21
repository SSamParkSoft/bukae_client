import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import {
  getNestedRecord,
  getString,
  pickNumber,
  pickString,
  pickTimestamp,
  type JsonRecord,
} from '@/lib/vercel/drains'

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function getKSTDateStart(daysAgo: number): string {
  const kstNow = Date.now() + KST_OFFSET_MS
  const kstMidnight = Math.floor(kstNow / (24 * 60 * 60 * 1000)) * (24 * 60 * 60 * 1000)
  return new Date(kstMidnight - KST_OFFSET_MS - daysAgo * 24 * 60 * 60 * 1000).toISOString()
}

function parseJsonRecord(value: unknown): JsonRecord | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as JsonRecord
  }

  if (typeof value !== 'string') return null

  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as JsonRecord
      : null
  } catch {
    return null
  }
}

function getEventData(record: JsonRecord): JsonRecord {
  return getNestedRecord(record, ['eventData', 'properties', 'metadata'])
    ?? parseJsonRecord(record.eventData)
    ?? parseJsonRecord(record.properties)
    ?? parseJsonRecord(record.metadata)
    ?? {}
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
    browser_name: pickString(record, ['browserName', 'browser', 'clientName']),
    browser_version: pickString(record, ['browserVersion', 'clientVersion']),
    os_name: pickString(record, ['osName', 'os']),
    session_id: pickString(record, ['sessionId']) ?? pickString(eventData, ['sessionId']),
    device_id: pickString(record, ['deviceId']),
    vercel_environment: pickString(record, ['vercelEnvironment', 'environment']),
    vercel_url: pickString(record, ['vercelUrl']),
    deployment_id: pickString(record, ['deploymentId', 'deployment']),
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

interface VercelAnalyticsEventRow {
  id: string
  event_type: string | null
  event_name: string | null
  occurred_at: string
  path: string | null
  route: string | null
  country: string | null
  device_type: string | null
  browser_name: string | null
  session_id: string | null
  device_id: string | null
  app_project_id: string | null
  user_email: string | null
  action_id: string | null
  raw_payload: JsonRecord
  received_at: string
}

interface VercelSpeedMetricRow {
  id: string
  metric_type: string
  value: number
  occurred_at: string
  path: string | null
  route: string | null
  country: string | null
  device_type: string | null
  browser_name: string | null
  raw_payload: JsonRecord
  received_at: string
}

export interface VercelTopItemViewModel {
  key: string
  label: string
  count: number
}

export interface VercelRecentEventViewModel {
  id: string
  eventType: string
  eventName: string
  path: string
  projectId: string | null
  feature: string | null
  checkPoint: string | null
  status: string | null
  actionId: string | null
  userEmail: string | null
  device: string | null
  browser: string | null
  country: string | null
  receivedAtLabel: string
}

export interface VercelMetricSummaryViewModel {
  metricType: string
  count: number
  average: number
  p75: number
  worst: number
  unit: string
  tone: 'neutral' | 'warn' | 'bad'
}

export interface VercelSlowRouteViewModel {
  key: string
  metricType: string
  path: string
  route: string | null
  value: number
  unit: string
  device: string | null
  browser: string | null
  receivedAtLabel: string
  tone: 'neutral' | 'warn' | 'bad'
}

export interface VercelObservabilityViewModel {
  loadedAtLabel: string
  overview: {
    analyticsEventsToday: number
    speedMetricsToday: number
    pageviewsLast7Days: number
    customEventsLast7Days: number
    uniqueSessionsLast7Days: number
    measuredRoutesLast7Days: number
  }
  topPaths: VercelTopItemViewModel[]
  topEvents: VercelTopItemViewModel[]
  recentEvents: VercelRecentEventViewModel[]
  speedMetrics: VercelMetricSummaryViewModel[]
  slowRoutes: VercelSlowRouteViewModel[]
}

function addCount(map: Map<string, number>, key: string | null | undefined) {
  if (!key) return
  map.set(key, (map.get(key) ?? 0) + 1)
}

function toTopItems(map: Map<string, number>, limit: number): VercelTopItemViewModel[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({
      key: label,
      label,
      count,
    }))
}

function getRowEventData(row: VercelAnalyticsEventRow): JsonRecord {
  return getEventData(row.raw_payload ?? {})
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100
}

function getMetricUnit(metricType: string): string {
  return metricType === 'CLS' ? '' : 'ms'
}

function getMetricTone(metricType: string, value: number): 'neutral' | 'warn' | 'bad' {
  switch (metricType) {
    case 'CLS':
      if (value > 0.25) return 'bad'
      if (value > 0.1) return 'warn'
      return 'neutral'
    case 'LCP':
      if (value > 4000) return 'bad'
      if (value > 2500) return 'warn'
      return 'neutral'
    case 'INP':
      if (value > 500) return 'bad'
      if (value > 200) return 'warn'
      return 'neutral'
    case 'TTFB':
      if (value > 1800) return 'bad'
      if (value > 800) return 'warn'
      return 'neutral'
    case 'FCP':
      if (value > 3000) return 'bad'
      if (value > 1800) return 'warn'
      return 'neutral'
    default:
      return 'neutral'
  }
}

function percentile(values: number[], ratio: number): number {
  if (!values.length) return 0

  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.ceil(sorted.length * ratio) - 1
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))]
}

export async function getVercelObservabilityViewModel(): Promise<VercelObservabilityViewModel> {
  const projectId = getString(process.env.BUKAE_ANALYZE_VERCEL_PROJECT_ID)
  const since = getKSTDateStart(7)
  const today = getKSTDateStart(0)

  if (!projectId) {
    return {
      loadedAtLabel: formatDateTime(new Date().toISOString()),
      overview: {
        analyticsEventsToday: 0,
        speedMetricsToday: 0,
        pageviewsLast7Days: 0,
        customEventsLast7Days: 0,
        uniqueSessionsLast7Days: 0,
        measuredRoutesLast7Days: 0,
      },
      topPaths: [],
      topEvents: [],
      recentEvents: [],
      speedMetrics: [],
      slowRoutes: [],
    }
  }

  const [analyticsResult, speedResult] = await Promise.all([
    getSupabaseAdminClient()
      .from('vercel_analytics_events')
      .select('*')
      .eq('vercel_project_id', projectId)
      .gte('received_at', since)
      .order('received_at', { ascending: false })
      .limit(1000),
    getSupabaseAdminClient()
      .from('vercel_speed_metrics')
      .select('*')
      .eq('vercel_project_id', projectId)
      .gte('received_at', since)
      .order('received_at', { ascending: false })
      .limit(1000),
  ])

  if (analyticsResult.error) throw analyticsResult.error
  if (speedResult.error) throw speedResult.error

  const analyticsEvents = (analyticsResult.data ?? []) as VercelAnalyticsEventRow[]
  const speedMetrics = (speedResult.data ?? []) as VercelSpeedMetricRow[]
  const topPathCounts = new Map<string, number>()
  const topEventCounts = new Map<string, number>()
  const sessionIds = new Set<string>()
  const speedRouteKeys = new Set<string>()

  for (const event of analyticsEvents) {
    addCount(topPathCounts, event.path)
    if (event.event_type === 'event') addCount(topEventCounts, event.event_name)

    const sessionKey = event.session_id ?? event.device_id
    if (sessionKey) sessionIds.add(sessionKey)
  }

  for (const metric of speedMetrics) {
    if (metric.path) speedRouteKeys.add(metric.path)
  }

  const groupedMetrics = new Map<string, number[]>()
  for (const metric of speedMetrics) {
    const values = groupedMetrics.get(metric.metric_type) ?? []
    values.push(metric.value)
    groupedMetrics.set(metric.metric_type, values)
  }

  const metricSummaries = [...groupedMetrics.entries()]
    .map(([metricType, values]) => {
      const average = values.reduce((sum, value) => sum + value, 0) / values.length
      const p75 = percentile(values, 0.75)
      const worst = Math.max(...values)

      return {
        metricType,
        count: values.length,
        average: roundMetric(average),
        p75: roundMetric(p75),
        worst: roundMetric(worst),
        unit: getMetricUnit(metricType),
        tone: getMetricTone(metricType, p75),
      }
    })
    .sort((a, b) => a.metricType.localeCompare(b.metricType))

  return {
    loadedAtLabel: formatDateTime(new Date().toISOString()),
    overview: {
      analyticsEventsToday: analyticsEvents.filter((event) => event.received_at >= today).length,
      speedMetricsToday: speedMetrics.filter((metric) => metric.received_at >= today).length,
      pageviewsLast7Days: analyticsEvents.filter((event) => event.event_type === 'pageview').length,
      customEventsLast7Days: analyticsEvents.filter((event) => event.event_type === 'event').length,
      uniqueSessionsLast7Days: sessionIds.size,
      measuredRoutesLast7Days: speedRouteKeys.size,
    },
    topPaths: toTopItems(topPathCounts, 10),
    topEvents: toTopItems(topEventCounts, 10),
    recentEvents: analyticsEvents.slice(0, 30).map((event) => {
      const eventData = getRowEventData(event)

      return {
        id: event.id,
        eventType: event.event_type ?? '-',
        eventName: event.event_name ?? '-',
        path: event.path ?? '-',
        projectId: event.app_project_id ?? pickString(eventData, ['projectId', 'appProjectId']),
        feature: pickString(eventData, ['feature']),
        checkPoint: pickString(eventData, ['checkPoint']),
        status: pickString(eventData, ['opsStatus', 'status']),
        actionId: event.action_id ?? pickString(eventData, ['actionId', 'traceId']),
        userEmail: event.user_email ?? pickString(eventData, ['userEmail']),
        device: event.device_type,
        browser: event.browser_name ?? pickString(event.raw_payload, ['clientName']),
        country: event.country,
        receivedAtLabel: formatDateTime(event.received_at),
      }
    }),
    speedMetrics: metricSummaries,
    slowRoutes: speedMetrics
      .map((metric) => ({
        key: metric.id,
        metricType: metric.metric_type,
        path: metric.path ?? '-',
        route: metric.route,
        value: roundMetric(metric.value),
        unit: getMetricUnit(metric.metric_type),
        device: metric.device_type,
        browser: metric.browser_name ?? pickString(metric.raw_payload, ['clientName']),
        receivedAtLabel: formatDateTime(metric.received_at),
        tone: getMetricTone(metric.metric_type, metric.value),
      }))
      .sort((a, b) => {
        const toneRank = { bad: 2, warn: 1, neutral: 0 }
        return toneRank[b.tone] - toneRank[a.tone] || b.value - a.value
      })
      .slice(0, 20),
  }
}
