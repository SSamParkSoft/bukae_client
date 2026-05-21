import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { getSentryEventsByIssueId } from '@/lib/ops/events'
import { getSentryRowCorrelationFields } from '@/lib/ops/sentryMetadata'
import { getSentryIssueTimeline } from '@/lib/ops/timeline'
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

export default async function SentryIssuePage({
  params,
}: {
  params: Promise<{ issueId: string }>
}) {
  const session = await requireOpsSession()

  const { issueId } = await params
  const events = await getSentryEventsByIssueId(issueId)

  if (events.length === 0) notFound()

  const latest = events[0]
  const latestCorrelation = getSentryRowCorrelationFields(latest)
  const timeline = await getSentryIssueTimeline(events)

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
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-white/50">Sentry 이슈</p>
              <h1 className="mt-1 break-all text-2xl font-semibold tracking-normal text-white">
                {issueId}
              </h1>
            </div>
            {latest.web_url ? (
              <a
                href={latest.web_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-white/15 px-3 text-sm font-medium text-white/75 transition hover:bg-white/10"
              >
                Sentry 열기
                <ExternalLink className="size-4" />
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">최근 수신</p>
            <p className="mt-2 text-base font-semibold text-white">{formatDate(latest.received_at)}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">레벨</p>
            <p className="mt-2 text-base font-semibold text-white">{latest.level ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">환경</p>
            <p className="mt-2 text-base font-semibold text-white">{latest.environment ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">릴리즈</p>
            <p className="mt-2 break-all text-base font-semibold text-white">{latest.release ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">프로젝트 ID</p>
            <p className="mt-2 break-all text-base font-semibold text-white">{latestCorrelation.projectId ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">연결 키</p>
            <p className="mt-2 break-all font-mono text-sm text-white">{latestCorrelation.actionId ?? latestCorrelation.traceId ?? '-'}</p>
          </div>
        </section>

        <section className="mt-6 rounded-lg border border-white/10 bg-white/6">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-white">관련 타임라인</h2>
            <p className="mt-1 text-sm text-white/45">
              같은 프로젝트, 사용자, 연결 키로 묶이는 운영 이벤트와 사용자 행동을 함께 봅니다.
            </p>
          </div>
          <TimelineTable items={timeline} />
        </section>

        <section className="mt-6 rounded-lg border border-white/10 bg-white/6">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-white">이슈 요약</h2>
          </div>
          <dl className="grid gap-4 p-5 text-sm md:grid-cols-2">
            <div>
              <dt className="font-medium text-white/50">제목</dt>
              <dd className="mt-1 text-white">{latest.title ?? '-'}</dd>
            </div>
            <div>
              <dt className="font-medium text-white/50">Culprit</dt>
              <dd className="mt-1 break-all text-white">{latest.culprit ?? '-'}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-6 rounded-lg border border-white/10 bg-white/6">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-white">수신 로그</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                <tr>
                  <th className="px-5 py-3 font-medium">시간</th>
                  <th className="px-5 py-3 font-medium">이벤트 ID</th>
                  <th className="px-5 py-3 font-medium">레벨</th>
                  <th className="px-5 py-3 font-medium">환경</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {events.map((event) => (
                  <tr key={event.id} className="transition hover:bg-white/5">
                    <td className="px-5 py-3 text-white/50">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {formatDate(event.received_at)}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-medium text-white">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {event.event_id ?? '-'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-white/65">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {event.level ?? '-'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-white/65">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {event.environment ?? '-'}
                      </Link>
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
