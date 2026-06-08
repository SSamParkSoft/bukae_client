import { getOpsEventUserEmail } from './eventMetadata'
import { getSentryRowCorrelationFields } from './sentryMetadata'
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
  handoffId: string | null
  handoffOpenCount: number | null
  mobileVisitorId: string | null
  userEmail: string | null
  page: string
  deviceCategory: string | null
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

export interface OpsFlowDropoffStepViewModel {
  key: string
  href: string
  flow: string
  flowLabel: string
  step: string
  stepLabel: string
  reached: number
  viewed: number
  started: number
  succeeded: number
  failed: number
  blocked: number
  abandoned: number
  incomplete: number
  successRate: number
  failureRate: number
  blockedRate: number
  abandonedRate: number
  incompleteRate: number
  reachRate: number
  previousSucceeded: number | null
  previousReached: number | null
  dropoffFromPrevious: number | null
  dropoffFromPreviousRate: number | null
  topFailures: Array<{
    code: string
    label: string
    count: number
  }>
}

export interface OpsFlowDropoffViewModel {
  period: OpsFlowDropoffPeriodOption
  totalProjects: number
  finalStepReached: number
  finalStepReachRate: number
  largestDropoff: {
    label: string
    count: number
    rate: number
  } | null
  basisLabel: string
  steps: OpsFlowDropoffStepViewModel[]
  funnels: Array<{
    flow: string
    label: string
    reached: number
    viewed: number
    started: number
    succeeded: number
    failed: number
    blocked: number
    abandoned: number
    incomplete: number
    successRate: number
    failureRate: number
    abandonedRate: number
    incompleteRate: number
    reachRate: number
  }>
}

export type OpsFlowDropoffPeriod = '7d' | '30d' | '90d' | 'all'

export interface OpsFlowDropoffPeriodOption {
  id: OpsFlowDropoffPeriod
  label: string
  description: string
  days: number | null
}

export interface OpsUxBlockerViewModel {
  key: string
  type: 'validation_loop' | 'stuck_after_start' | 'blocked_state'
  typeLabel: string
  severity: 'warning' | 'error'
  userEmail: string | null
  projectId: string | null
  flow: string
  flowLabel: string
  step: string
  stepLabel: string
  evidenceCount: number
  lastSeen: string
  lastSeenLabel: string
  representativeIssue: string
  href: string
}

export interface OpsUnknownErrorViewModel {
  key: string
  rawCode: string
  rawMessage: string
  flow: string
  flowLabel: string
  step: string
  stepLabel: string
  count: number
  affectedUsers: number
  affectedProjects: number
  latestSeen: string
  latestSeenLabel: string
  sentryPermalink: string | null
  suggestedCategory: string
}

export interface OpsDeploymentSummaryInput {
  id: string
  url: string | null
  state: string | null
  target: string | null
  branch: string | null
  createdAt: string | null
}

export interface OpsSentryIssueViewModel {
  issueId: string
  title: string
  flow: string
  flowLabel: string
  step: string
  stepLabel: string
  affectedUsers: number
  count: number
  firstSeen: string
  firstSeenLabel: string
  lastSeen: string
  lastSeenLabel: string
  status: string
  release: string | null
  permalink: string | null
  href: string
}

export interface OpsLatestSentryIssueViewModel extends OpsSentryIssueViewModel {
  level: string | null
  projectId: string | null
  userEmail: string | null
  traceId: string | null
  path: string | null
  eventId: string
  eventHref: string
}

export interface OpsDeployHealthViewModel {
  deploymentId: string
  release: string
  branch: string
  deployedAt: string
  deployedAtLabel: string
  deploymentUrl: string | null
  windowLabel: string
  errorCountBefore: number
  errorCountAfter: number
  newIssueCount: number
  failedFlows: Array<{
    flow: string
    flowLabel: string
    count: number
  }>
}

export interface OpsUserSummaryViewModel {
  userEmail: string
  isNewToday: boolean
  totalProjects: number
  succeededProjects: number
  failedProjects: number
  lastActiveAt: string
  lastActiveAtLabel: string
  href: string
}

export interface OpsUserProjectViewModel {
  projectId: string
  firstSeenAt: string
  firstSeenAtLabel: string
  lastActiveAt: string
  lastActiveAtLabel: string
  currentStage: string
  hasSucceeded: boolean
  hasFailed: boolean
  failedCount: number
  representativeIssue: string
  href: string
  progress: Array<{
    flow: string
    label: string
    reached: boolean
    succeeded: boolean
    failed: boolean
  }>
}

export interface OpsMobileHandoffViewModel {
  totalVisits: number
  abandoned: number
  shareAttempts: number
  shareSucceeded: number
  shareFailed: number
  pcOpened: number
  sharedButNotOpened: number
  pcOpenedWithoutUse: number
  pcUsedAfterOpen: number
  abandonRate: number
  shareConversionRate: number
  pcOpenRate: number
  pcUsageRate: number
  recentEvents: OpsEventViewModel[]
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
      reachedHref: string
      succeededHref: string
      failedHref: string
    }>
  }
  recentEventGroups: OpsEventGroupViewModel[]
  recentEvents: OpsEventViewModel[]
  recentFailures: OpsEventViewModel[]
  userSummaries: OpsUserSummaryViewModel[]
  projectProgress: OpsProgressViewModel[]
  errorPriorities: OpsErrorPriorityViewModel[]
  flowDropoff: OpsFlowDropoffViewModel
  uxBlockers: OpsUxBlockerViewModel[]
  unknownErrors: OpsUnknownErrorViewModel[]
  sentryIssues: OpsSentryIssueViewModel[]
  latestSentryIssues: OpsLatestSentryIssueViewModel[]
  mobileHandoff: OpsMobileHandoffViewModel
  deployHealth: OpsDeployHealthViewModel | null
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

export const flowDropoffPeriodOptions: OpsFlowDropoffPeriodOption[] = [
  {
    id: '7d',
    label: '최근 7일',
    description: '최근 7일 동안 생성된 프로젝트',
    days: 7,
  },
  {
    id: '30d',
    label: '최근 30일',
    description: '최근 30일 동안 생성된 프로젝트',
    days: 30,
  },
  {
    id: '90d',
    label: '최근 90일',
    description: '최근 90일 동안 생성된 프로젝트',
    days: 90,
  },
  {
    id: 'all',
    label: '전체',
    description: '전체 로그에서 발견된 프로젝트',
    days: null,
  },
]

const defaultFlowDropoffPeriod = flowDropoffPeriodOptions[1]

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
  mobile_pc_handoff: '모바일 PC 전환 안내',
  mobile_pc_open: 'PC 핸드오프 URL 진입',
  planning_setup_submit: '기획 입력 제출',
  ai_planning_answer: 'AI 기획 답변 제출',
  shooting_guide_generation: '촬영 가이드 생성',
  unknown: '미분류 단계',
}

const stepOrder = Object.keys(stepLabels)

const issueSeverityByCode: Record<string, OpsIssueViewItem['severity']> = {
  timeout: 'error',
  http_400: 'warning',
  validation_error: 'warning',
  auth_error: 'error',
  network_error: 'error',
  server_error: 'fatal',
  mobile_only_block: 'info',
  mobile_dropoff: 'warning',
  mobile_share_failed: 'warning',
  abandoned: 'warning',
  unknown: 'warning',
}

const issueLabelByCode: Record<string, (stepLabel: string) => string> = {
  timeout: (stepLabel) => `${stepLabel}에서 시간초과`,
  http_400: (stepLabel) => `${stepLabel}에서 400 에러 발생`,
  validation_error: (stepLabel) => `${stepLabel}에서 입력값 검증 실패`,
  auth_error: (stepLabel) => `${stepLabel}에서 인증 오류 발생`,
  network_error: (stepLabel) => `${stepLabel}에서 네트워크 요청 실패`,
  server_error: (stepLabel) => `${stepLabel}에서 서버 오류 발생`,
  mobile_only_block: () => '모바일 접속자에게 PC 접속 안내 노출',
  mobile_dropoff: () => '모바일 안내 후 이탈',
  mobile_share_failed: () => '모바일 URL 공유 실패',
  abandoned: (stepLabel) => `${stepLabel}에서 이탈`,
  unknown: (stepLabel) => `${stepLabel}에서 알 수 없는 오류 발생`,
}

const statusLabels: Record<string, string> = {
  viewed: '조회',
  started: '시작',
  succeeded: '성공',
  failed: '실패',
  blocked: '차단',
  abandoned: '이탈',
  unknown: '미분류',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function getNestedString(value: unknown, path: string[]): string | null {
  let current: unknown = value

  for (const key of path) {
    if (!isRecord(current)) return null
    current = current[key]
  }

  return getString(current)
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
  if (eventName.endsWith('_succeeded')) return 'succeeded'
  if (eventName.endsWith('_failed')) return 'failed'
  if (eventName.endsWith('_blocked')) return 'blocked'
  if (eventName.endsWith('_abandoned')) return 'abandoned'
  if (eventName.endsWith('_completed')) return 'succeeded'
  if (eventName.endsWith('_started')) return 'started'
  if (eventName.endsWith('_viewed')) return 'viewed'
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
  if ((status === 'failed' || status === 'blocked' || status === 'abandoned') && codes.size === 0) {
    codes.add(status === 'abandoned' ? 'abandoned' : 'unknown')
  }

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
    handoffId: getString(metadata.handoffId),
    handoffOpenCount: null,
    mobileVisitorId: getString(metadata.mobileVisitorId),
    userEmail: getOpsEventUserEmail(event),
    page: getString(metadata.page) ?? 'unknown',
    deviceCategory: getString(metadata.deviceCategory),
    flow,
    flowLabel: flowLabels[flow] ?? flow,
    step,
    stepLabel,
    status,
    statusLabel: statusLabels[status] ?? status,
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

function getDistinctProjectIds(events: OpsEventViewModel[]): Set<string> {
  return new Set(events.map((event) => event.projectId).filter((projectId): projectId is string => Boolean(projectId)))
}

function getKSTTodayStart(): string {
  const KST_OFFSET = 9 * 60 * 60 * 1000
  const kstNow = Date.now() + KST_OFFSET
  const kstMidnight = Math.floor(kstNow / (24 * 60 * 60 * 1000)) * (24 * 60 * 60 * 1000)
  return new Date(kstMidnight - KST_OFFSET).toISOString()
}

function getKSTDateStart(daysAgo: number, now = new Date()): string {
  const KST_OFFSET = 9 * 60 * 60 * 1000
  const kstNow = now.getTime() + KST_OFFSET
  const kstMidnight = Math.floor(kstNow / (24 * 60 * 60 * 1000)) * (24 * 60 * 60 * 1000)
  return new Date(kstMidnight - KST_OFFSET - daysAgo * 24 * 60 * 60 * 1000).toISOString()
}

export function resolveOpsFlowDropoffPeriod(value: string | string[] | undefined): OpsFlowDropoffPeriodOption {
  const id = Array.isArray(value) ? value[0] : value
  return flowDropoffPeriodOptions.find((option) => option.id === id) ?? defaultFlowDropoffPeriod
}

export function createOpsFlowDropoffCohort(
  events: OpsEventViewModel[],
  period = defaultFlowDropoffPeriod,
  now = new Date()
): {
  events: OpsEventViewModel[]
  projectIds: Set<string>
} {
  const projectFirstSeen = new Map<string, string>()

  events.forEach((event) => {
    if (!event.projectId) return

    const existing = projectFirstSeen.get(event.projectId)
    if (!existing || event.createdAt < existing) {
      projectFirstSeen.set(event.projectId, event.createdAt)
    }
  })

  const periodStart = period.days === null ? null : getKSTDateStart(period.days, now)
  const projectIds = new Set(
    Array.from(projectFirstSeen.entries())
      .filter(([, firstSeenAt]) => !periodStart || firstSeenAt >= periodStart)
      .map(([projectId]) => projectId)
  )

  return {
    events: events.filter((event) => event.projectId && projectIds.has(event.projectId)),
    projectIds,
  }
}

function createUserSummaries(events: OpsEventViewModel[]): OpsUserSummaryViewModel[] {
  const todayStart = getKSTTodayStart()
  const userGroups = new Map<string, OpsEventViewModel[]>()

  events.forEach((event) => {
    if (!event.userEmail) return
    userGroups.set(event.userEmail, [...(userGroups.get(event.userEmail) ?? []), event])
  })

  return Array.from(userGroups.entries())
    .map(([userEmail, userEvents]) => {
      const projectIds = [...new Set(userEvents.map((e) => e.projectId).filter(Boolean) as string[])]
      const projects = projectIds.map((projectId) => {
        const projectEvents = userEvents.filter((e) => e.projectId === projectId)
        const succeeded = projectEvents.some((e) => e.status === 'succeeded')
        const failed = projectEvents.some((e) => e.status === 'failed' || (e.status !== 'abandoned' && e.issues.length > 0))
        return { succeeded, failed }
      })

      const sorted = [...userEvents].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      const oldest = sorted[0]
      const latest = sorted[sorted.length - 1]

      return {
        userEmail,
        isNewToday: oldest.createdAt >= todayStart,
        totalProjects: projects.length,
        succeededProjects: projects.filter((p) => p.succeeded).length,
        failedProjects: projects.filter((p) => p.failed && !p.succeeded).length,
        lastActiveAt: latest.createdAt,
        lastActiveAtLabel: latest.createdAtLabel,
        href: `/dashboard/user-progress/${encodeURIComponent(userEmail)}`,
      }
    })
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))
}

export function createUserProjectSummaries(events: OpsEventViewModel[], userEmail: string): OpsUserProjectViewModel[] {
  const userEvents = events.filter((e) => e.userEmail === userEmail && e.projectId)
  const projectGroups = new Map<string, OpsEventViewModel[]>()

  userEvents.forEach((event) => {
    const pid = event.projectId!
    projectGroups.set(pid, [...(projectGroups.get(pid) ?? []), event])
  })

  return Array.from(projectGroups.entries())
    .map(([projectId, projectEvents]) => {
      const sorted = [...projectEvents].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      const oldest = sorted[0]
      const latest = sorted[sorted.length - 1]
      const failedEvents = projectEvents.filter((e) => e.status === 'failed' || (e.status !== 'abandoned' && e.issues.length > 0))
      const hasSucceeded = projectEvents.some((e) => e.status === 'succeeded')

      return {
        projectId,
        firstSeenAt: oldest.createdAt,
        firstSeenAtLabel: oldest.createdAtLabel,
        lastActiveAt: latest.createdAt,
        lastActiveAtLabel: latest.createdAtLabel,
        currentStage: `${latest.flowLabel} / ${latest.stepLabel}`,
        hasSucceeded,
        hasFailed: failedEvents.length > 0,
        failedCount: failedEvents.length,
        representativeIssue: failedEvents[0]?.issues[0]?.label ?? '-',
        href: `/projects/${encodeURIComponent(projectId)}`,
        progress: flowOrder.map((flow) => {
          const flowEvents = projectEvents.filter((e) => e.flow === flow)
          return {
            flow,
            label: flowLabels[flow],
            reached: flowEvents.length > 0,
            succeeded: flowEvents.some((e) => e.status === 'succeeded'),
            failed: flowEvents.some((e) => e.status === 'failed' || (e.status !== 'abandoned' && e.issues.length > 0)),
          }
        }),
      }
    })
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))
}

function createMobileHandoff(events: OpsEventViewModel[]): OpsMobileHandoffViewModel {
  const mobileHandoffEvents = events.filter((event) =>
    event.step === 'mobile_pc_handoff' ||
    event.step === 'mobile_url_share' ||
    event.step === 'mobile_pc_open' ||
    event.eventName === 'mobile_url_share_clicked' ||
    event.eventName === 'mobile_url_share_failed' ||
    Boolean(event.handoffId)
  )
  const visits = events.filter((e) => e.step === 'mobile_pc_handoff' && e.status === 'viewed').length
  const abandoned = events.filter((e) => e.step === 'mobile_pc_handoff' && e.status === 'abandoned').length
  const shareEvents = events.filter((e) => e.step === 'mobile_url_share' || e.eventName === 'mobile_url_share_clicked' || e.eventName === 'mobile_url_share_failed')
  const shareAttempts = shareEvents.filter((e) => e.status === 'started').length
  const shareSucceededEvents = shareEvents.filter((e) => e.status === 'succeeded')
  const shareSucceeded = shareSucceededEvents.length
  const shareFailed = shareEvents.filter((e) => e.status === 'failed').length
  const pcOpenedEvents = events.filter((e) => e.step === 'mobile_pc_open' && e.status === 'succeeded')
  const pcOpened = countDistinct(pcOpenedEvents, (event) => event.handoffId)
  const pcOpenCounts = pcOpenedEvents.reduce<Map<string, number>>((acc, event) => {
    if (!event.handoffId) return acc
    acc.set(event.handoffId, (acc.get(event.handoffId) ?? 0) + 1)
    return acc
  }, new Map())
  const sharedHandoffIds = new Set(shareSucceededEvents.map((event) => event.handoffId).filter((handoffId): handoffId is string => Boolean(handoffId)))
  const pcOpenedHandoffIds = new Set(pcOpenedEvents.map((event) => event.handoffId).filter((handoffId): handoffId is string => Boolean(handoffId)))
  const usedAfterOpenHandoffIds = new Set<string>()

  pcOpenedEvents.forEach((openedEvent) => {
    if (!openedEvent.handoffId) return

    const usedAfterOpen = events.some((event) =>
      event.handoffId === openedEvent.handoffId &&
      event.createdAt > openedEvent.createdAt &&
      event.step !== 'mobile_pc_handoff' &&
      event.step !== 'mobile_url_share' &&
      event.step !== 'mobile_pc_open'
    )

    if (usedAfterOpen) {
      usedAfterOpenHandoffIds.add(openedEvent.handoffId)
    }
  })

  const sharedButNotOpened = Array.from(sharedHandoffIds).filter((handoffId) => !pcOpenedHandoffIds.has(handoffId)).length
  const pcUsedAfterOpen = usedAfterOpenHandoffIds.size
  const pcOpenedWithoutUse = Math.max(0, pcOpened - pcUsedAfterOpen)
  const recentEvents = [...mobileHandoffEvents]
    .filter((event) => event.eventName !== 'mobile_access_blocked')
    .map((event) => ({
      ...event,
      handoffOpenCount: event.handoffId ? pcOpenCounts.get(event.handoffId) ?? 0 : null,
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 50)

  return {
    totalVisits: visits,
    abandoned,
    shareAttempts,
    shareSucceeded,
    shareFailed,
    pcOpened,
    sharedButNotOpened,
    pcOpenedWithoutUse,
    pcUsedAfterOpen,
    abandonRate: ratio(abandoned, visits),
    shareConversionRate: ratio(shareSucceeded, visits),
    pcOpenRate: ratio(pcOpened, shareSucceeded),
    pcUsageRate: ratio(pcUsedAfterOpen, pcOpened),
    recentEvents,
  }
}

function ratio(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 1000) / 10
}

function getFlowRank(flow: string): number {
  const index = flowOrder.findIndex((item) => item === flow)
  return index === -1 ? flowOrder.length : index
}

function getStepRank(step: string): number {
  const index = stepOrder.indexOf(step)
  return index === -1 ? stepOrder.length : index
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
      const lastFailed = sorted.find((event) => event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0))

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
            failed: flowEvents.some((event) => event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0)),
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
      const failedEvents = sorted.filter((event) => event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0))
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

function createFlowDropoff(
  events: OpsEventViewModel[],
  period = defaultFlowDropoffPeriod,
  now = new Date()
): OpsFlowDropoffViewModel {
  const cohort = createOpsFlowDropoffCohort(events, period, now)
  const cohortEvents = cohort.events
  const cohortProjectIds = cohort.projectIds
  const totalProjects = cohortProjectIds.size
  const stageGroups = new Map<string, OpsEventViewModel[]>()

  cohortEvents.forEach((event) => {
    const key = `${event.flow}:${event.step}`
    stageGroups.set(key, [...(stageGroups.get(key) ?? []), event])
  })

  const steps = Array.from(stageGroups.entries())
    .map(([key, group]) => {
      const latest = group[0]
      const reachedProjectIds = getDistinctProjectIds(group)
      const succeededProjectIds = getDistinctProjectIds(group.filter((event) => event.status === 'succeeded'))
      const failedProjectIds = getDistinctProjectIds(group.filter((event) => event.status === 'failed' || (event.status !== 'blocked' && event.status !== 'abandoned' && event.issues.length > 0)))
      const blockedProjectIds = getDistinctProjectIds(group.filter((event) => event.status === 'blocked'))
      const abandonedProjectIds = getDistinctProjectIds(group.filter((event) => event.status === 'abandoned'))
      const terminalProjectIds = new Set([
        ...succeededProjectIds,
        ...failedProjectIds,
        ...blockedProjectIds,
        ...abandonedProjectIds,
      ])
      const reached = reachedProjectIds.size
      const viewed = getDistinctProjectIds(group.filter((event) => event.status === 'viewed')).size
      const started = getDistinctProjectIds(group.filter((event) => event.status === 'started')).size
      const succeeded = succeededProjectIds.size
      const failed = failedProjectIds.size
      const blocked = blockedProjectIds.size
      const abandoned = abandonedProjectIds.size
      const incomplete = Math.max(0, reached - terminalProjectIds.size)
      const failureCounts = new Map<string, { label: string; count: number }>()

      group.forEach((event) => {
        event.issues.forEach((issue) => {
          const existing = failureCounts.get(issue.code)
          failureCounts.set(issue.code, {
            label: issue.label,
            count: (existing?.count ?? 0) + 1,
          })
        })
      })

      return {
        key,
        href: `/dashboard/flow-dropoff/detail?flow=${encodeURIComponent(latest.flow)}&step=${encodeURIComponent(latest.step)}&period=${period.id}`,
        flow: latest.flow,
        flowLabel: latest.flowLabel,
        step: latest.step,
        stepLabel: latest.stepLabel,
        reached,
        viewed,
        started,
        succeeded,
        failed,
        blocked,
        abandoned,
        incomplete,
        successRate: ratio(succeeded, reached),
        failureRate: ratio(failed, reached),
        blockedRate: ratio(blocked, reached),
        abandonedRate: ratio(abandoned, reached),
        incompleteRate: ratio(incomplete, reached),
        reachRate: ratio(reached, totalProjects),
        previousSucceeded: null,
        previousReached: null,
        dropoffFromPrevious: null,
        dropoffFromPreviousRate: null,
        topFailures: Array.from(failureCounts.entries())
          .map(([code, value]) => ({
            code,
            label: value.label,
            count: value.count,
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 3),
      } satisfies OpsFlowDropoffStepViewModel
    })
    .sort((a, b) =>
      getFlowRank(a.flow) - getFlowRank(b.flow) ||
      getStepRank(a.step) - getStepRank(b.step) ||
      a.step.localeCompare(b.step)
    )

  const stepsWithDropoff = steps.map((step, index) => {
    const previous = steps
      .slice(0, index)
      .reverse()
      .find((item) => item.flow === step.flow)
    if (!previous) return step

    const dropoffCount = Math.max(0, previous.reached - step.reached)
    const dropoff = previous.reached > 0
      ? ratio(dropoffCount, previous.reached)
      : 0

    return {
      ...step,
      previousSucceeded: previous.succeeded,
      previousReached: previous.reached,
      dropoffFromPrevious: dropoffCount,
      dropoffFromPreviousRate: dropoff,
    }
  })
  const largestDropoff = stepsWithDropoff
    .filter((step) => step.dropoffFromPrevious !== null)
    .sort((a, b) =>
      (b.dropoffFromPrevious ?? 0) - (a.dropoffFromPrevious ?? 0) ||
      (b.dropoffFromPreviousRate ?? 0) - (a.dropoffFromPreviousRate ?? 0)
    )[0]
  const finalStep = [...stepsWithDropoff]
    .reverse()
    .find((step) => step.flow === 'shooting_guide') ?? stepsWithDropoff.at(-1)

  return {
    period,
    totalProjects,
    finalStepReached: finalStep?.reached ?? 0,
    finalStepReachRate: ratio(finalStep?.reached ?? 0, totalProjects),
    largestDropoff: largestDropoff
      ? {
        label: `${largestDropoff.flowLabel} / ${largestDropoff.stepLabel}`,
        count: largestDropoff.dropoffFromPrevious ?? 0,
        rate: largestDropoff.dropoffFromPreviousRate ?? 0,
      }
      : null,
    basisLabel: '프로젝트 최초 ops 로그 생성일 기준, project_id 중복 제거',
    steps: stepsWithDropoff,
    funnels: flowOrder.map((flow) => {
      const flowEvents = cohortEvents.filter((event) => event.flow === flow)
      const reachedProjectIds = getDistinctProjectIds(flowEvents)
      const succeededProjectIds = getDistinctProjectIds(flowEvents.filter((event) => event.status === 'succeeded'))
      const failedProjectIds = getDistinctProjectIds(flowEvents.filter((event) => event.status === 'failed' || (event.status !== 'blocked' && event.status !== 'abandoned' && event.issues.length > 0)))
      const blockedProjectIds = getDistinctProjectIds(flowEvents.filter((event) => event.status === 'blocked'))
      const abandonedProjectIds = getDistinctProjectIds(flowEvents.filter((event) => event.status === 'abandoned'))
      const terminalProjectIds = new Set([
        ...succeededProjectIds,
        ...failedProjectIds,
        ...blockedProjectIds,
        ...abandonedProjectIds,
      ])
      const reached = reachedProjectIds.size
      const viewed = getDistinctProjectIds(flowEvents.filter((event) => event.status === 'viewed')).size
      const started = getDistinctProjectIds(flowEvents.filter((event) => event.status === 'started')).size
      const succeeded = succeededProjectIds.size
      const failed = failedProjectIds.size
      const blocked = blockedProjectIds.size
      const abandoned = abandonedProjectIds.size
      const incomplete = Math.max(0, reached - terminalProjectIds.size)

      return {
        flow,
        label: flowLabels[flow],
        reached,
        viewed,
        started,
        succeeded,
        failed,
        blocked,
        abandoned,
        incomplete,
        successRate: ratio(succeeded, reached),
        failureRate: ratio(failed, reached),
        abandonedRate: ratio(abandoned, reached),
        incompleteRate: ratio(incomplete, reached),
        reachRate: ratio(reached, totalProjects),
      }
    }),
  }
}

function createUxBlockers(events: OpsEventViewModel[]): OpsUxBlockerViewModel[] {
  const groups = new Map<string, OpsEventViewModel[]>()

  events.forEach((event) => {
    const owner = event.projectId ?? event.userEmail ?? event.id
    const key = `${owner}:${event.flow}:${event.step}`
    groups.set(key, [...(groups.get(key) ?? []), event])
  })

  return Array.from(groups.entries())
    .flatMap(([key, group]) => {
      const sorted = [...group].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      const latest = sorted[0]
      const succeeded = sorted.filter((event) => event.status === 'succeeded').length
      const failed = sorted.filter((event) => event.status === 'failed').length
      const blocked = sorted.filter((event) => event.status === 'blocked').length
      const started = sorted.filter((event) => event.status === 'started').length
      const validationEvents = sorted.filter((event) =>
        event.issues.some((issue) => issue.code === 'validation_error' || issue.code === 'http_400')
      )
      const terminalCount = succeeded + failed + blocked
      const href = latest.projectId
        ? `/projects/${encodeURIComponent(latest.projectId)}`
        : `/events/${latest.id}`

      const base = {
        userEmail: latest.userEmail,
        projectId: latest.projectId,
        flow: latest.flow,
        flowLabel: latest.flowLabel,
        step: latest.step,
        stepLabel: latest.stepLabel,
        lastSeen: latest.createdAt,
        lastSeenLabel: latest.createdAtLabel,
        href,
      }

      const blockers: OpsUxBlockerViewModel[] = []

      if (validationEvents.length >= 2) {
        blockers.push({
          ...base,
          key: `${key}:validation_loop`,
          type: 'validation_loop',
          typeLabel: '검증 실패 반복',
          severity: 'warning',
          evidenceCount: validationEvents.length,
          representativeIssue: validationEvents[0].issues[0]?.label ?? '입력값 검증 실패 반복',
        })
      }

      if (started > 0 && terminalCount === 0) {
        blockers.push({
          ...base,
          key: `${key}:stuck_after_start`,
          type: 'stuck_after_start',
          typeLabel: '시작 후 종료 없음',
          severity: 'warning',
          evidenceCount: started,
          representativeIssue: 'started 이후 succeeded/failed/blocked 이벤트가 없습니다.',
        })
      }

      if (blocked > 0) {
        blockers.push({
          ...base,
          key: `${key}:blocked_state`,
          type: 'blocked_state',
          typeLabel: '차단 상태',
          severity: 'error',
          evidenceCount: blocked,
          representativeIssue: sorted.find((event) => event.status === 'blocked')?.issues[0]?.label ?? 'blocked 이벤트가 발생했습니다.',
        })
      }

      return blockers
    })
    .sort((a, b) => {
      const severityDiff = Number(b.severity === 'error') - Number(a.severity === 'error')
      if (severityDiff !== 0) return severityDiff
      const evidenceDiff = b.evidenceCount - a.evidenceCount
      if (evidenceDiff !== 0) return evidenceDiff
      return new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
    })
}

function suggestErrorCategory(code: string, message: string): string {
  const haystack = `${code} ${message}`.toLowerCase()

  if (haystack.includes('fetch') || haystack.includes('network')) return 'network_error'
  if (haystack.includes('timeout') || haystack.includes('timed out')) return 'timeout'
  if (haystack.includes('parse') || haystack.includes('json')) return 'parse_error'
  if (haystack.includes('project') || haystack.includes('user') || haystack.includes('context')) return 'missing_context'
  if (haystack.includes('400') || haystack.includes('validation')) return 'validation_error'
  if (haystack.includes('500') || haystack.includes('server')) return 'server_error'

  return 'needs_triage'
}

function createUnknownErrors(events: OpsEventViewModel[]): OpsUnknownErrorViewModel[] {
  const unknownEvents = events.filter((event) =>
    event.issues.some((issue) => (
      issue.code === 'unknown' ||
      issue.code === 'parse_error' ||
      issue.code === 'missing_context' ||
      issue.label.toLowerCase().includes('failed to fetch')
    ))
  )
  const groups = new Map<string, OpsEventViewModel[]>()

  unknownEvents.forEach((event) => {
    const code = event.issues.find((issue) => issue.code === 'unknown')?.code ?? event.issues[0]?.code ?? 'unknown'
    const key = `${code}:${event.flow}:${event.step}`
    groups.set(key, [...(groups.get(key) ?? []), event])
  })

  return Array.from(groups.entries())
    .map(([key, group]) => {
      const sorted = [...group].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      const latest = sorted[0]
      const issue = latest.issues.find((item) => key.startsWith(`${item.code}:`)) ?? latest.issues[0]
      const rawCode = issue?.code ?? 'unknown'
      const rawMessage = issue?.label ?? '알 수 없는 오류'

      return {
        key,
        rawCode,
        rawMessage,
        flow: latest.flow,
        flowLabel: latest.flowLabel,
        step: latest.step,
        stepLabel: latest.stepLabel,
        count: group.length,
        affectedUsers: countDistinct(group, (event) => event.userEmail),
        affectedProjects: countDistinct(group, (event) => event.projectId),
        latestSeen: latest.createdAt,
        latestSeenLabel: latest.createdAtLabel,
        sentryPermalink: latest.sentryPermalink,
        suggestedCategory: suggestErrorCategory(rawCode, rawMessage),
      }
    })
    .sort((a, b) => b.affectedUsers - a.affectedUsers || b.count - a.count)
}

function getSentryUserKey(event: SentryEventRow): string | null {
  return getNestedString(event.metadata, ['event', 'user', 'email']) ??
    getNestedString(event.metadata, ['event', 'user', 'id']) ??
    getNestedString(event.metadata, ['user', 'email']) ??
    getNestedString(event.metadata, ['user', 'id'])
}

function getIssueStatus(event: SentryEventRow): string {
  return getNestedString(event.metadata, ['issue', 'status']) ??
    getNestedString(event.metadata, ['event', 'status']) ??
    getString(event.metadata.status) ??
    'unknown'
}

function getIssueFlowStep(
  linkedEvents: OpsEventViewModel[],
  latestSentryEvent: SentryEventRow
): { flow: string; step: string } {
  if (linkedEvents.length > 0) {
    const counts = linkedEvents.reduce<Map<string, number>>((acc, event) => {
      const key = `${event.flow}:${event.step}`
      acc.set(key, (acc.get(key) ?? 0) + 1)
      return acc
    }, new Map())
    const [key] = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0] ?? []
    const [flow, step] = key?.split(':') ?? []

    return {
      flow: flow || 'unknown',
      step: step || 'unknown',
    }
  }

  const correlation = getSentryRowCorrelationFields(latestSentryEvent)

  return {
    flow: correlation.feature ?? 'unknown',
    step: correlation.checkPoint ?? 'unknown',
  }
}

function createSentryIssues(
  events: OpsEventViewModel[],
  sentryEvents: SentryEventRow[]
): OpsSentryIssueViewModel[] {
  const groups = new Map<string, SentryEventRow[]>()

  sentryEvents.forEach((event) => {
    if (!event.issue_id) return
    groups.set(event.issue_id, [...(groups.get(event.issue_id) ?? []), event])
  })

  return Array.from(groups.entries())
    .map(([issueId, group]) => {
      const sorted = [...group].sort((a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime())
      const latest = sorted[0]
      const first = sorted[sorted.length - 1]
      const linkedEvents = events.filter((event) =>
        event.sentryIssueId === issueId || Boolean(latest.web_url && event.sentryPermalink === latest.web_url)
      )
      const { flow, step } = getIssueFlowStep(linkedEvents, latest)
      const sentryAffectedUsers = countDistinct(group, getSentryUserKey)
      const affectedUsers = countDistinct(linkedEvents, (event) => event.userEmail) || sentryAffectedUsers

      return {
        issueId,
        title: latest.title ?? latest.culprit ?? 'Untitled issue',
        flow,
        flowLabel: flowLabels[flow] ?? flow,
        step,
        stepLabel: stepLabels[step] ?? step,
        affectedUsers,
        count: group.length,
        firstSeen: first.received_at,
        firstSeenLabel: formatDate(first.received_at),
        lastSeen: latest.received_at,
        lastSeenLabel: formatDate(latest.received_at),
        status: getIssueStatus(latest),
        release: latest.release,
        permalink: latest.web_url,
        href: `/sentry/${encodeURIComponent(issueId)}`,
      }
    })
    .sort((a, b) => b.affectedUsers - a.affectedUsers || b.count - a.count || new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime())
}

function createLatestSentryIssues(sentryEvents: SentryEventRow[]): OpsLatestSentryIssueViewModel[] {
  return sentryEvents
    .filter((event) => event.issue_id)
    .map((event) => {
      const correlation = getSentryRowCorrelationFields(event)
      const flow = correlation.feature ?? 'unknown'
      const step = correlation.checkPoint ?? 'unknown'
      const issueId = event.issue_id ?? event.id

      return {
        issueId,
        title: event.title ?? event.culprit ?? 'Untitled issue',
        flow,
        flowLabel: flowLabels[flow] ?? flow,
        step,
        stepLabel: stepLabels[step] ?? step,
        affectedUsers: event.user_email ? 1 : 0,
        count: 1,
        firstSeen: event.received_at,
        firstSeenLabel: formatDate(event.received_at),
        lastSeen: event.received_at,
        lastSeenLabel: formatDate(event.received_at),
        status: getIssueStatus(event),
        release: event.release,
        permalink: event.web_url,
        href: `/sentry/${encodeURIComponent(issueId)}`,
        level: event.level,
        projectId: correlation.projectId,
        userEmail: correlation.userEmail,
        traceId: correlation.traceId ?? correlation.actionId,
        path: correlation.path,
        eventId: event.id,
        eventHref: `/sentry/${encodeURIComponent(issueId)}/events/${event.id}`,
      }
    })
    .sort((a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime())
}

function normalizeDeploymentUrl(url: string | null): string | null {
  if (!url) return null
  return url.startsWith('http') ? url : `https://${url}`
}

function createDeployHealth({
  events,
  sentryEvents,
  deployment,
  loadedAt,
}: {
  events: OpsEventViewModel[]
  sentryEvents: SentryEventRow[]
  deployment: OpsDeploymentSummaryInput | null
  loadedAt: Date
}): OpsDeployHealthViewModel | null {
  if (!deployment?.createdAt) return null

  const deployedAt = new Date(deployment.createdAt)
  if (Number.isNaN(deployedAt.getTime())) return null

  const loadedAtTime = loadedAt.getTime()
  const deployedAtTime = deployedAt.getTime()
  const oneHour = 60 * 60 * 1000
  const maxWindow = 7 * 24 * oneHour
  const afterWindow = Math.max(oneHour, Math.min(Math.max(loadedAtTime - deployedAtTime, oneHour), maxWindow))
  const beforeStartTime = deployedAtTime - afterWindow
  const afterEndTime = deployedAtTime + afterWindow
  const failedEvents = events.filter((event) => event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0))
  const beforeEvents = failedEvents.filter((event) => {
    const time = new Date(event.createdAt).getTime()
    return time >= beforeStartTime && time < deployedAtTime
  })
  const afterEvents = failedEvents.filter((event) => {
    const time = new Date(event.createdAt).getTime()
    return time >= deployedAtTime && time <= afterEndTime
  })
  const failedFlowCounts = afterEvents.reduce<Map<string, number>>((acc, event) => {
    acc.set(event.flow, (acc.get(event.flow) ?? 0) + 1)
    return acc
  }, new Map())
  const windowHours = Math.max(1, Math.round(afterWindow / oneHour))

  return {
    deploymentId: deployment.id,
    release: deployment.id,
    branch: deployment.branch ?? '-',
    deployedAt: deployment.createdAt,
    deployedAtLabel: formatDate(deployedAt),
    deploymentUrl: normalizeDeploymentUrl(deployment.url),
    windowLabel: `전후 ${windowHours}시간`,
    errorCountBefore: beforeEvents.length,
    errorCountAfter: afterEvents.length,
    newIssueCount: countDistinct(
      sentryEvents.filter((event) => new Date(event.received_at).getTime() >= deployedAtTime),
      (event) => event.issue_id
    ),
    failedFlows: Array.from(failedFlowCounts.entries())
      .map(([flow, count]) => ({
        flow,
        flowLabel: flowLabels[flow] ?? flow,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  }
}

export function createOpsDashboardViewModel({
  events,
  sentryEvents,
  deployment = null,
  loadedAt = new Date(),
  flowDropoffPeriod = defaultFlowDropoffPeriod,
}: {
  events: OpsEventRow[]
  sentryEvents: SentryEventRow[]
  deployment?: OpsDeploymentSummaryInput | null
  loadedAt?: Date
  flowDropoffPeriod?: OpsFlowDropoffPeriodOption
}): OpsDashboardViewModel {
  const eventModels = createOpsEventViewModels(events)
  const coreEvents = eventModels.filter((e) =>
    e.step !== 'mobile_pc_handoff' &&
    e.step !== 'mobile_url_share' &&
    e.step !== 'mobile_pc_open'
  )
  const failedEvents = coreEvents.filter((event) => event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0))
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
      totalEvents: coreEvents.length,
      failedEvents: failedEvents.length,
      affectedUsers: countDistinct(failedEvents, (event) => event.userEmail),
      affectedProjects: countDistinct(failedEvents, (event) => event.projectId),
      newSentryIssues: countDistinct(sentryEvents, (event) => event.issue_id),
      mostFailedStage,
      recentSevereEvent,
      risingFailureStage: mostFailedStage,
      flowProgress: flowOrder.map((flow) => {
        const flowEvents = coreEvents.filter((event) => event.flow === flow)
        const succeededEvents = flowEvents.filter((event) => event.status === 'succeeded')
        const failedEvents = flowEvents.filter((event) =>
          event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0)
        )
        const flowParam = encodeURIComponent(flow)

        return {
          flow,
          label: flowLabels[flow],
          reached: getDistinctProjectIds(flowEvents).size,
          succeeded: getDistinctProjectIds(succeededEvents).size,
          failed: getDistinctProjectIds(failedEvents).size,
          reachedHref: `/dashboard/overview/flow-progress?flow=${flowParam}&status=reached`,
          succeededHref: `/dashboard/overview/flow-progress?flow=${flowParam}&status=succeeded`,
          failedHref: `/dashboard/overview/flow-progress?flow=${flowParam}&status=failed`,
        }
      }),
    },
    recentEventGroups: createRecentEventGroups(coreEvents),
    recentEvents: coreEvents.slice(0, 50),
    recentFailures: failedEvents.slice(0, 20),
    userSummaries: createUserSummaries(coreEvents),
    projectProgress: groupProgress(coreEvents, 'project'),
    errorPriorities: createErrorPriorities(coreEvents),
    flowDropoff: createFlowDropoff(coreEvents, flowDropoffPeriod, loadedAt),
    uxBlockers: createUxBlockers(coreEvents),
    unknownErrors: createUnknownErrors(coreEvents),
    sentryIssues: createSentryIssues(coreEvents, sentryEvents),
    latestSentryIssues: createLatestSentryIssues(sentryEvents),
    mobileHandoff: createMobileHandoff(eventModels),
    deployHealth: createDeployHealth({
      events: coreEvents,
      sentryEvents,
      deployment,
      loadedAt,
    }),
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
