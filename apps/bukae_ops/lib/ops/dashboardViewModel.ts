import { getOpsEventUserEmail } from './eventMetadata'
import type { OpsEventRow, SentryEventRow } from './types'

export interface OpsIssueViewItem {
  label: string
  code: string
  severity: 'info' | 'warning' | 'error' | 'fatal'
}

export interface OpsEventViewModel {
  id: string
  eventName: string
  createdAt: string
  createdAtLabel: string
  projectId: string | null
  userEmail: string | null
  page: string
  flow: string
  flowLabel: string
  step: string
  stepLabel: string
  status: string
  statusLabel: string
  httpStatus: number | null
  issues: OpsIssueViewItem[]
  sentryIssueId: string | null
  sentryPermalink: string | null
}

export interface OpsEventGroupViewModel {
  key: string
  href: string
  latestEventId: string
  latestCreatedAt: string
  latestCreatedAtLabel: string
  projectId: string | null
  userEmail: string | null
  currentStage: string
  statusLabel: string
  eventCount: number
  failedCount: number
  issueCount: number
  representativeIssue: string
}

export interface OpsProgressViewModel {
  key: string
  userEmail: string | null
  projectId: string | null
  currentStage: string
  lastSucceededStage: string
  lastFailedStage: string
  representativeIssue: string
  progress: Array<{
    flow: string
    label: string
    reached: boolean
    succeeded: boolean
    failed: boolean
  }>
  updatedAt: string
  updatedAtLabel: string
}

export interface OpsErrorPriorityViewModel {
  key: string
  code: string
  label: string
  flow: string
  step: string
  count: number
  affectedUsers: number
  affectedProjects: number
  latestSeen: string
  latestSeenLabel: string
  sentryPermalink: string | null
  severity: OpsIssueViewItem['severity']
}

export interface OpsDashboardViewModel {
  loadedAtLabel: string
  overview: {
    totalEvents: number
    failedEvents: number
    affectedUsers: number
    affectedProjects: number
    newSentryIssues: number
    mostFailedStage: string
    recentSevereEvent: OpsEventViewModel | null
    risingFailureStage: string
    flowProgress: Array<{
      flow: string
      label: string
      reached: number
      succeeded: number
      failed: number
    }>
  }
  recentEventGroups: OpsEventGroupViewModel[]
  recentEvents: OpsEventViewModel[]
  recentFailures: OpsEventViewModel[]
  userProgress: OpsProgressViewModel[]
  projectProgress: OpsProgressViewModel[]
  errorPriorities: OpsErrorPriorityViewModel[]
  ingestionHealth: {
    sentryWebhookCount: number
    supabaseInsertSucceeded: number
    supabaseInsertFailed: number
    skippedWebhookCount: number
    unknownErrorRatio: number
    missingProjectIdRatio: number
    missingUserEmailRatio: number
    missingFlowRatio: number
    missingStepRatio: number
    rawEventCountLast7Days: number
    summaryUpdatedAtLabel: string
  }
}

const flowOrder = ['analysis', 'planning_setup', 'ai_planning', 'shooting_guide'] as const

const flowLabels: Record<string, string> = {
  analysis: 'AI 분석',
  planning_setup: '기획 입력',
  ai_planning: 'AI 기획',
  shooting_guide: '촬영 가이드',
  auth: '인증',
  home: '홈',
  unknown: '미분류',
}

const stepLabels: Record<string, string> = {
  bootstrap: '초기 데이터 로딩',
  reference_url: '레퍼런스 URL 제출',
  result_view: '분석 결과 로딩',
  planning_setup_submit: '기획 입력 제출',
  ai_planning_answer: 'AI 기획 답변 제출',
  shooting_guide_generation: '촬영 가이드 생성',
  unknown: '미분류 단계',
}

const issueSeverityByCode: Record<string, OpsIssueViewItem['severity']> = {
  timeout: 'error',
  http_400: 'warning',
  validation_error: 'warning',
  auth_error: 'error',
  network_error: 'error',
  server_error: 'fatal',
  unknown: 'warning',
}

const issueLabelByCode: Record<string, (stepLabel: string) => string> = {
  timeout: (stepLabel) => `${stepLabel}에서 시간초과`,
  http_400: (stepLabel) => `${stepLabel}에서 400 에러 발생`,
  validation_error: (stepLabel) => `${stepLabel}에서 입력값 검증 실패`,
  auth_error: (stepLabel) => `${stepLabel}에서 인증 오류 발생`,
  network_error: (stepLabel) => `${stepLabel}에서 네트워크 요청 실패`,
  server_error: (stepLabel) => `${stepLabel}에서 서버 오류 발생`,
  unknown: (stepLabel) => `${stepLabel}에서 알 수 없는 오류 발생`,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function getNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function getStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
    : []
}

function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(typeof value === 'string' ? new Date(value) : value)
}

function normalizeStatus(status: string | null, eventName: string): string {
  if (status === 'completed') return 'succeeded'
  if (status) return status
  if (eventName.endsWith('_failed')) return 'failed'
  if (eventName.endsWith('_completed')) return 'succeeded'
  if (eventName.endsWith('_started')) return 'started'
  return 'unknown'
}

function normalizeFlow(metadata: Record<string, unknown>, eventName: string): string {
  const flow = getString(metadata.flow)
  if (flow) return flow
  if (eventName.startsWith('analysis_')) return 'analysis'
  if (eventName.startsWith('planning_')) return 'planning_setup'
  if (eventName.startsWith('generation_')) return 'shooting_guide'
  return 'unknown'
}

function normalizeStep(metadata: Record<string, unknown>, eventName: string): string {
  const step = getString(metadata.step)
  if (step) return step
  if (eventName.startsWith('analysis_')) return 'reference_url'
  if (eventName.startsWith('planning_')) return 'planning_setup_submit'
  if (eventName.startsWith('generation_')) return 'shooting_guide_generation'
  return 'unknown'
}

function httpStatusToCategory(status: number | null): string | null {
  if (!status) return null
  if (status === 400) return 'http_400'
  if (status === 401 || status === 403) return 'auth_error'
  if (status >= 500) return 'server_error'
  return null
}

function createIssues({
  errorCategories,
  httpStatus,
  status,
  stepLabel,
}: {
  errorCategories: string[]
  httpStatus: number | null
  status: string
  stepLabel: string
}): OpsIssueViewItem[] {
  const codes = new Set(errorCategories)
  const httpCategory = httpStatusToCategory(httpStatus)
  if (httpCategory) codes.add(httpCategory)
  if ((status === 'failed' || status === 'blocked') && codes.size === 0) codes.add('unknown')

  return Array.from(codes).map((code) => ({
    label: issueLabelByCode[code]?.(stepLabel) ?? `${stepLabel}에서 문제 발생`,
    code,
    severity: issueSeverityByCode[code] ?? 'warning',
  }))
}

function toEventViewModel(event: OpsEventRow): OpsEventViewModel {
  const metadata = isRecord(event.metadata) ? event.metadata : {}
  const flow = normalizeFlow(metadata, event.event_name)
  const step = normalizeStep(metadata, event.event_name)
  const status = normalizeStatus(event.status, event.event_name)
  const stepLabel = stepLabels[step] ?? step
  const httpStatus = getNumber(metadata.httpStatus)

  return {
    id: event.id,
    eventName: event.event_name,
    createdAt: event.created_at,
    createdAtLabel: formatDate(event.created_at),
    projectId: event.project_id ?? getString(metadata.projectId),
    userEmail: getOpsEventUserEmail(event),
    page: getString(metadata.page) ?? 'unknown',
    flow,
    flowLabel: flowLabels[flow] ?? flow,
    step,
    stepLabel,
    status,
    statusLabel: status === 'succeeded' ? '성공' : status === 'failed' ? '실패' : status,
    httpStatus,
    issues: createIssues({
      errorCategories: getStringArray(metadata.errorCategories),
      httpStatus,
      status,
      stepLabel,
    }),
    sentryIssueId: getString(metadata.sentryIssueId),
    sentryPermalink: getString(metadata.sentryPermalink),
  }
}

export function createOpsEventViewModels(events: OpsEventRow[]): OpsEventViewModel[] {
  return events
    .map(toEventViewModel)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

function countDistinct<T>(items: T[], getKey: (item: T) => string | null): number {
  return new Set(items.map(getKey).filter(Boolean)).size
}

function ratio(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 1000) / 10
}

function groupProgress(events: OpsEventViewModel[], mode: 'user' | 'project'): OpsProgressViewModel[] {
  const groups = new Map<string, OpsEventViewModel[]>()

  events.forEach((event) => {
    const key = mode === 'user'
      ? event.userEmail ?? event.projectId ?? event.id
      : event.projectId ?? event.userEmail ?? event.id
    groups.set(key, [...(groups.get(key) ?? []), event])
  })

  return Array.from(groups.entries())
    .map(([key, group]) => {
      const sorted = [...group].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      const latest = sorted[0]
      const lastSucceeded = sorted.find((event) => event.status === 'succeeded')
      const lastFailed = sorted.find((event) => event.status === 'failed' || event.issues.length > 0)

      return {
        key,
        userEmail: latest.userEmail,
        projectId: latest.projectId,
        currentStage: `${latest.flowLabel} / ${latest.stepLabel}`,
        lastSucceededStage: lastSucceeded ? `${lastSucceeded.flowLabel} / ${lastSucceeded.stepLabel}` : '-',
        lastFailedStage: lastFailed ? `${lastFailed.flowLabel} / ${lastFailed.stepLabel}` : '-',
        representativeIssue: lastFailed?.issues[0]?.label ?? '-',
        progress: flowOrder.map((flow) => {
          const flowEvents = sorted.filter((event) => event.flow === flow)
          return {
            flow,
            label: flowLabels[flow],
            reached: flowEvents.length > 0,
            succeeded: flowEvents.some((event) => event.status === 'succeeded'),
            failed: flowEvents.some((event) => event.status === 'failed' || event.issues.length > 0),
          }
        }),
        updatedAt: latest.createdAt,
        updatedAtLabel: latest.createdAtLabel,
      }
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

function createRecentEventGroups(events: OpsEventViewModel[]): OpsEventGroupViewModel[] {
  const groups = new Map<string, OpsEventViewModel[]>()

  events.forEach((event) => {
    const key = event.projectId
      ? `${event.userEmail ?? 'unknown'}:${event.projectId}`
      : `event:${event.id}`
    groups.set(key, [...(groups.get(key) ?? []), event])
  })

  return Array.from(groups.entries())
    .map(([key, group]) => {
      const sorted = [...group].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      const latest = sorted[0]
      const failedEvents = sorted.filter((event) => event.status === 'failed' || event.issues.length > 0)
      const representativeIssue = failedEvents[0]?.issues[0]?.label ?? '-'

      return {
        key,
        href: latest.projectId
          ? `/projects/${encodeURIComponent(latest.projectId)}`
          : `/events/${latest.id}`,
        latestEventId: latest.id,
        latestCreatedAt: latest.createdAt,
        latestCreatedAtLabel: latest.createdAtLabel,
        projectId: latest.projectId,
        userEmail: latest.userEmail,
        currentStage: `${latest.flowLabel} / ${latest.stepLabel}`,
        statusLabel: latest.statusLabel,
        eventCount: sorted.length,
        failedCount: failedEvents.length,
        issueCount: sorted.reduce((acc, event) => acc + event.issues.length, 0),
        representativeIssue,
      }
    })
    .sort((a, b) => new Date(b.latestCreatedAt).getTime() - new Date(a.latestCreatedAt).getTime())
}

function createErrorPriorities(events: OpsEventViewModel[]): OpsErrorPriorityViewModel[] {
  const groups = new Map<string, OpsEventViewModel[]>()

  events.forEach((event) => {
    event.issues.forEach((issue) => {
      const key = `${issue.code}:${event.flow}:${event.step}`
      groups.set(key, [...(groups.get(key) ?? []), event])
    })
  })

  return Array.from(groups.entries())
    .map(([key, group]) => {
      const sorted = [...group].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      const latest = sorted[0]
      const issue = latest.issues.find((item) => key.startsWith(`${item.code}:`)) ?? latest.issues[0]

      return {
        key,
        code: issue.code,
        label: issue.label,
        flow: latest.flowLabel,
        step: latest.stepLabel,
        count: group.length,
        affectedUsers: countDistinct(group, (event) => event.userEmail),
        affectedProjects: countDistinct(group, (event) => event.projectId),
        latestSeen: latest.createdAt,
        latestSeenLabel: latest.createdAtLabel,
        sentryPermalink: latest.sentryPermalink,
        severity: issue.severity,
      }
    })
    .sort((a, b) => b.affectedUsers - a.affectedUsers || b.count - a.count)
}

export function createOpsDashboardViewModel({
  events,
  sentryEvents,
  loadedAt = new Date(),
}: {
  events: OpsEventRow[]
  sentryEvents: SentryEventRow[]
  loadedAt?: Date
}): OpsDashboardViewModel {
  const eventModels = createOpsEventViewModels(events)
  const failedEvents = eventModels.filter((event) => event.status === 'failed' || event.issues.length > 0)
  const stageCounts = failedEvents.reduce<Map<string, number>>((acc, event) => {
    const key = `${event.flowLabel} / ${event.stepLabel}`
    acc.set(key, (acc.get(key) ?? 0) + 1)
    return acc
  }, new Map())
  const mostFailedStage = Array.from(stageCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '-'
  const recentSevereEvent = failedEvents.find((event) =>
    event.issues.some((issue) => issue.severity === 'fatal' || issue.severity === 'error')
  ) ?? failedEvents[0] ?? null

  return {
    loadedAtLabel: formatDate(loadedAt),
    overview: {
      totalEvents: eventModels.length,
      failedEvents: failedEvents.length,
      affectedUsers: countDistinct(failedEvents, (event) => event.userEmail),
      affectedProjects: countDistinct(failedEvents, (event) => event.projectId),
      newSentryIssues: countDistinct(sentryEvents, (event) => event.issue_id),
      mostFailedStage,
      recentSevereEvent,
      risingFailureStage: mostFailedStage,
      flowProgress: flowOrder.map((flow) => {
        const flowEvents = eventModels.filter((event) => event.flow === flow)
        return {
          flow,
          label: flowLabels[flow],
          reached: flowEvents.length,
          succeeded: flowEvents.filter((event) => event.status === 'succeeded').length,
          failed: flowEvents.filter((event) => event.status === 'failed' || event.issues.length > 0).length,
        }
      }),
    },
    recentEventGroups: createRecentEventGroups(eventModels),
    recentEvents: eventModels.slice(0, 50),
    recentFailures: failedEvents.slice(0, 20),
    userProgress: groupProgress(eventModels, 'user'),
    projectProgress: groupProgress(eventModels, 'project'),
    errorPriorities: createErrorPriorities(eventModels),
    ingestionHealth: {
      sentryWebhookCount: sentryEvents.length,
      supabaseInsertSucceeded: eventModels.length,
      supabaseInsertFailed: eventModels.filter((event) => event.eventName === 'ops_insert_failed').length,
      skippedWebhookCount: sentryEvents.filter((event) => getString(event.metadata.skippedReason)).length,
      unknownErrorRatio: ratio(eventModels.filter((event) => event.issues.some((issue) => issue.code === 'unknown')).length, eventModels.length),
      missingProjectIdRatio: ratio(eventModels.filter((event) => !event.projectId).length, eventModels.length),
      missingUserEmailRatio: ratio(eventModels.filter((event) => !event.userEmail).length, eventModels.length),
      missingFlowRatio: ratio(eventModels.filter((event) => event.flow === 'unknown').length, eventModels.length),
      missingStepRatio: ratio(eventModels.filter((event) => event.step === 'unknown').length, eventModels.length),
      rawEventCountLast7Days: eventModels.length,
      summaryUpdatedAtLabel: formatDate(loadedAt),
    },
  }
}
