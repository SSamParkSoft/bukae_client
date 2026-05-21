import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { requireOpsSession } from '@/lib/auth/session'
import {
  createOpsEventViewModels,
  createOpsFlowDropoffCohort,
  resolveOpsFlowDropoffPeriod,
  type OpsEventViewModel,
} from '@/lib/ops/dashboardViewModel'
import { getOpsDashboardData } from '@/lib/ops/events'
import { DashboardPageFrame, SectionPanel } from '../../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

type StatusBucket = 'viewed' | 'started' | 'succeeded' | 'failed' | 'blocked' | 'abandoned' | 'unknown'

const statusBuckets: Array<{
  key: StatusBucket
  label: string
  description: string
}> = [
  { key: 'viewed', label: 'viewed', description: '페이지 또는 단계에 도달한 로그' },
  { key: 'started', label: 'started', description: '액션이 시작됐지만 아직 종료되지 않은 로그' },
  { key: 'succeeded', label: 'succeeded', description: '성공 종료 로그' },
  { key: 'failed', label: 'failed', description: '실패 또는 문제 감지 로그' },
  { key: 'blocked', label: 'blocked', description: '입력 검증 등으로 차단된 로그' },
  { key: 'abandoned', label: 'abandoned', description: '안내 또는 단계 도달 후 이탈한 로그' },
  { key: 'unknown', label: 'unknown', description: '상태를 분류하지 못한 로그' },
]

function getSearchParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? ''
}

function getEventBucket(event: OpsEventViewModel): StatusBucket {
  if (event.status === 'viewed') return 'viewed'
  if (event.status === 'started') return 'started'
  if (event.status === 'succeeded') return 'succeeded'
  if (event.status === 'blocked') return 'blocked'
  if (event.status === 'abandoned') return 'abandoned'
  if (event.status === 'failed' || event.issues.length > 0) return 'failed'

  return 'unknown'
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

function StatusBadge({ event }: { event: OpsEventViewModel }) {
  const toneClass = event.status === 'failed' || event.status === 'blocked' || (event.status !== 'abandoned' && event.issues.length > 0)
    ? 'border-red-400/30 bg-red-400/10 text-red-200'
    : event.status === 'succeeded'
      ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
      : event.status === 'abandoned'
        ? 'border-sky-400/30 bg-sky-400/10 text-sky-200'
      : 'border-white/10 bg-white/6 text-white/65'

  return (
    <span className={`inline-flex min-w-16 justify-center rounded border px-2 py-1 text-xs font-medium ${toneClass}`}>
      {event.statusLabel}
    </span>
  )
}

function IssueList({ event }: { event: OpsEventViewModel }) {
  if (event.issues.length === 0) return <span className="text-white/35">-</span>

  return (
    <div className="flex max-w-[360px] flex-wrap gap-1">
      {event.issues.map((issue) => (
        <span
          key={`${event.id}:${issue.code}`}
          className="rounded border border-red-400/30 bg-red-400/10 px-2 py-1 text-xs text-red-200"
        >
          {issue.label} ({issue.code})
        </span>
      ))}
    </div>
  )
}

function EventTable({ events }: { events: OpsEventViewModel[] }) {
  if (events.length === 0) {
    return <p className="px-5 py-8 text-sm text-white/50">해당 상태의 로그가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
        <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
          <tr>
            <th className="px-5 py-3 font-medium">시간</th>
            <th className="px-5 py-3 font-medium">이벤트</th>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">프로젝트 ID</th>
            <th className="px-5 py-3 font-medium">page</th>
            <th className="px-5 py-3 font-medium">상태</th>
            <th className="px-5 py-3 font-medium">감지된 문제</th>
            <th className="px-5 py-3 font-medium">HTTP</th>
            <th className="px-5 py-3 font-medium">Sentry</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {events.map((event) => (
            <tr key={event.id} className="transition hover:bg-white/5">
              <td className="px-5 py-3 text-white/50">
                <Link href={`/events/${event.id}`} className="block">
                  {formatDate(event.createdAt)}
                </Link>
              </td>
              <td className="px-5 py-3 font-medium text-white">
                <Link href={`/events/${event.id}`} className="block">
                  {event.eventName}
                </Link>
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={`/events/${event.id}`} className="block">
                  {event.userEmail ?? '-'}
                </Link>
              </td>
              <td className="px-5 py-3 font-mono text-xs text-white">
                {event.projectId ? (
                  <Link href={`/projects/${encodeURIComponent(event.projectId)}`} className="block">
                    {event.projectId}
                  </Link>
                ) : '-'}
              </td>
              <td className="px-5 py-3 text-white/65">
                <Link href={`/events/${event.id}`} className="block">
                  {event.page}
                </Link>
              </td>
              <td className="px-5 py-3">
                <StatusBadge event={event} />
              </td>
              <td className="px-5 py-3">
                <IssueList event={event} />
              </td>
              <td className="px-5 py-3 text-white/65">{event.httpStatus ?? '-'}</td>
              <td className="px-5 py-3 text-white/65">
                {event.sentryPermalink ? (
                  <a
                    href={event.sentryPermalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-100"
                  >
                    issue
                    <ExternalLink className="size-3" />
                  </a>
                ) : event.sentryIssueId ?? '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function FlowDropoffDetailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireOpsSession()

  const params = await searchParams
  const flow = getSearchParam(params.flow)
  const step = getSearchParam(params.step)
  const period = resolveOpsFlowDropoffPeriod(params.period)
  const dashboardData = await getOpsDashboardData({ includeAllEvents: true })
  const cohort = createOpsFlowDropoffCohort(createOpsEventViewModels(dashboardData.dashboardEvents), period)
  const events = cohort.events
    .filter((event) => event.flow === flow && event.step === step)
  const latest = events[0]
  const flowLabel = latest?.flowLabel ?? flow
  const stepLabel = latest?.stepLabel ?? step
  const groupedEvents = statusBuckets.map((bucket) => ({
    ...bucket,
    events: events.filter((event) => getEventBucket(event) === bucket.key),
  }))
  const incompleteCount = groupedEvents
    .filter((bucket) => bucket.key === 'viewed' || bucket.key === 'started' || bucket.key === 'unknown')
    .reduce((acc, bucket) => acc + bucket.events.length, 0)

  return (
    <DashboardPageFrame
      title={`${flowLabel} / ${stepLabel}`}
      description={`${period.description} 코호트의 수신 로그를 상태별로 나눠 확인합니다. viewed, started, unknown은 성공으로 보지 않고 미완료 후보로 봅니다.`}
    >
      <section className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {groupedEvents.map((bucket) => (
          <div key={bucket.key} className="rounded-lg border border-white/10 bg-white/6 p-4">
            <p className="text-sm font-medium text-white/55">{bucket.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-normal text-white">{bucket.events.length}</p>
            <p className="mt-1 text-xs text-white/45">{bucket.description}</p>
          </div>
        ))}
      </section>

      <div className="mt-4 rounded-lg border border-sky-400/20 bg-sky-400/10 px-4 py-3 text-sm text-sky-100">
        미완료 후보 {incompleteCount}건은 성공률에 포함하지 않았습니다.
      </div>

      <div className="mt-8 space-y-6">
        {groupedEvents.map((bucket) => (
          <SectionPanel key={bucket.key} title={`${bucket.label} 로그`}>
            <EventTable events={bucket.events} />
          </SectionPanel>
        ))}
      </div>
    </DashboardPageFrame>
  )
}
