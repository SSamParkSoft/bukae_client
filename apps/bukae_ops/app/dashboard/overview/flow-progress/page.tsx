import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { requireOpsSession } from '@/lib/auth/session'
import { createOpsEventViewModels, type OpsEventViewModel } from '@/lib/ops/dashboardViewModel'
import { getOpsDashboardData } from '@/lib/ops/events'
import { DashboardPageFrame, SectionPanel } from '../../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

type FlowProgressStatus = 'reached' | 'succeeded' | 'failed'

const statusLabels: Record<FlowProgressStatus, string> = {
  reached: '총 개수',
  succeeded: '성공',
  failed: '실패',
}

function getSearchParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? ''
}

function resolveStatus(value: string): FlowProgressStatus {
  if (value === 'succeeded' || value === 'failed') return value
  return 'reached'
}

function isFailedEvent(event: OpsEventViewModel): boolean {
  return event.status === 'failed' || (event.status !== 'abandoned' && event.issues.length > 0)
}

function filterEvents(
  events: OpsEventViewModel[],
  flow: string,
  status: FlowProgressStatus
) {
  const flowEvents = events.filter((event) => event.flow === flow)

  if (status === 'succeeded') {
    return flowEvents.filter((event) => event.status === 'succeeded')
  }

  if (status === 'failed') {
    return flowEvents.filter(isFailedEvent)
  }

  return flowEvents
}

function latestEventByProject(events: OpsEventViewModel[]) {
  const projectEvents = new Map<string, OpsEventViewModel>()

  events.forEach((event) => {
    if (!event.projectId) return

    const existing = projectEvents.get(event.projectId)
    if (!existing || event.createdAt > existing.createdAt) {
      projectEvents.set(event.projectId, event)
    }
  })

  return Array.from(projectEvents.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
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
  const toneClass = isFailedEvent(event)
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
    return <p className="px-5 py-8 text-sm text-white/50">해당 조건의 로그가 없습니다.</p>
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
            <th className="px-5 py-3 font-medium">단계</th>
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
              <td className="px-5 py-3 text-white/65">{event.stepLabel}</td>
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

export default async function FlowProgressDetailPage({
  searchParams,
}: {
  searchParams: Promise<{ flow?: string | string[]; status?: string | string[] }>
}) {
  await requireOpsSession()

  const params = await searchParams
  const flow = getSearchParam(params.flow)
  const status = resolveStatus(getSearchParam(params.status))
  const dashboardData = await getOpsDashboardData()
  const events = createOpsEventViewModels(dashboardData.dashboardEvents)
    .filter((event) =>
      event.step !== 'mobile_pc_handoff' &&
      event.step !== 'mobile_url_share' &&
      event.step !== 'mobile_pc_open'
    )
  const filteredEvents = filterEvents(events, flow, status)
  const projectEvents = latestEventByProject(filteredEvents)
  const latest = filteredEvents[0] ?? events.find((event) => event.flow === flow)
  const flowLabel = latest?.flowLabel ?? flow

  return (
    <DashboardPageFrame
      title={`${flowLabel} / ${statusLabels[status]}`}
      description="최근 7일 기준 플로우 진행률 숫자를 만든 프로젝트별 최신 이벤트를 확인합니다."
    >
      <SectionPanel title={`${statusLabels[status]} 프로젝트 ${projectEvents.length}개`}>
        <EventTable events={projectEvents} />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
