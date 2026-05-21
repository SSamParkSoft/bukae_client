import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { createOpsEventViewModels, type OpsEventViewModel } from '@/lib/ops/dashboardViewModel'
import { getOpsEventsByProjectId } from '@/lib/ops/events'
import { getProjectTimeline } from '@/lib/ops/timeline'
import { TimelineTable } from '@/app/dashboard/_components/TimelineTable'
import { OpsShell } from '@/app/dashboard/_components/OpsSidebar'

export const dynamic = 'force-dynamic'

function formatDate(value: string | null): string {
  if (!value) return '-'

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
  const toneClass = event.status === 'failed' || event.status === 'blocked'
    ? 'border-red-400/30 bg-red-400/10 text-red-200'
    : event.status === 'succeeded'
      ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
      : 'border-white/10 bg-white/6 text-white/65'

  return (
    <span className={`inline-flex min-w-14 justify-center rounded border px-2 py-1 text-xs font-medium ${toneClass}`}>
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

export default async function ProjectEventsPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const session = await requireOpsSession()

  const { projectId } = await params
  const [events, timeline] = await Promise.all([
    getOpsEventsByProjectId(projectId),
    getProjectTimeline(projectId),
  ])

  if (events.length === 0 && timeline.length === 0) notFound()

  const eventViewModels = createOpsEventViewModels(events)

  return (
    <OpsShell userEmail={session.user?.email}>
      <header className="border-b border-white/10 bg-[#10161d]">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium text-white/60 transition hover:text-white"
          >
            <ArrowLeft className="size-4" />
            대시보드
          </Link>
          <div className="mt-4">
            <p className="text-sm font-medium text-white/50">프로젝트 이벤트</p>
            <h1 className="mt-1 break-all text-2xl font-semibold tracking-normal text-white">
              {projectId}
            </h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <section className="mb-6 rounded-lg border border-white/10 bg-white/6">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-white">연결 타임라인</h2>
            <p className="mt-1 text-sm text-white/45">
              운영 이벤트, 사용자 행동 이벤트, Sentry 오류를 시간순으로 묶어 봅니다.
            </p>
          </div>
          <TimelineTable items={timeline} />
        </section>

        <section className="rounded-lg border border-white/10 bg-white/6">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-white">수신 로그</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
              <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                <tr>
                  <th className="px-5 py-3 font-medium">시간</th>
                  <th className="px-5 py-3 font-medium">이벤트</th>
                  <th className="px-5 py-3 font-medium">사용자</th>
                  <th className="px-5 py-3 font-medium">page / flow / step</th>
                  <th className="px-5 py-3 font-medium">상태</th>
                  <th className="px-5 py-3 font-medium">감지된 문제</th>
                  <th className="px-5 py-3 font-medium">HTTP</th>
                  <th className="px-5 py-3 font-medium">Sentry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {eventViewModels.map((event) => (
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
                    <td className="px-5 py-3 text-white/65">
                      <Link href={`/events/${event.id}`} className="block">
                        <span className="text-white">{event.page}</span>
                        <span className="mt-1 block text-xs text-white/45">
                          {event.flowLabel} / {event.stepLabel}
                        </span>
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge event={event} />
                    </td>
                    <td className="px-5 py-3">
                      <IssueList event={event} />
                    </td>
                    <td className="px-5 py-3 text-white/65">
                      {event.httpStatus ?? '-'}
                    </td>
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
        </section>
      </div>
    </OpsShell>
  )
}
