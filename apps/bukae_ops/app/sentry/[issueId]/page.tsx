import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { getSentryEventsByIssueId } from '@/lib/ops/events'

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
  await requireOpsSession()

  const { issueId } = await params
  const events = await getSentryEventsByIssueId(issueId)

  if (events.length === 0) notFound()

  const latest = events[0]

  return (
    <main className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 transition hover:text-zinc-950"
          >
            <ArrowLeft className="size-4" />
            대시보드
          </Link>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-500">Sentry 이슈</p>
              <h1 className="mt-1 break-all text-2xl font-semibold tracking-normal text-zinc-950">
                {issueId}
              </h1>
            </div>
            {latest.web_url ? (
              <a
                href={latest.web_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-300 px-3 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100"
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
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">최근 수신</p>
            <p className="mt-2 text-base font-semibold text-zinc-950">{formatDate(latest.received_at)}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">레벨</p>
            <p className="mt-2 text-base font-semibold text-zinc-950">{latest.level ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">환경</p>
            <p className="mt-2 text-base font-semibold text-zinc-950">{latest.environment ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">릴리즈</p>
            <p className="mt-2 break-all text-base font-semibold text-zinc-950">{latest.release ?? '-'}</p>
          </div>
        </section>

        <section className="mt-6 rounded-lg border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">이슈 요약</h2>
          </div>
          <dl className="grid gap-4 p-5 text-sm md:grid-cols-2">
            <div>
              <dt className="font-medium text-zinc-500">제목</dt>
              <dd className="mt-1 text-zinc-950">{latest.title ?? '-'}</dd>
            </div>
            <div>
              <dt className="font-medium text-zinc-500">Culprit</dt>
              <dd className="mt-1 break-all text-zinc-950">{latest.culprit ?? '-'}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-6 rounded-lg border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">수신 로그</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-5 py-3 font-medium">시간</th>
                  <th className="px-5 py-3 font-medium">이벤트 ID</th>
                  <th className="px-5 py-3 font-medium">레벨</th>
                  <th className="px-5 py-3 font-medium">환경</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {events.map((event) => (
                  <tr key={event.id} className="transition hover:bg-zinc-50">
                    <td className="px-5 py-3 text-zinc-500">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {formatDate(event.received_at)}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-medium text-zinc-950">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {event.event_id ?? '-'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
                      <Link href={`/sentry/${encodeURIComponent(issueId)}/events/${event.id}`} className="block">
                        {event.level ?? '-'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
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
    </main>
  )
}
