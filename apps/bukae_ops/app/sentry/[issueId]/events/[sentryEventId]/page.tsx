import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { getSentryEventById } from '@/lib/ops/events'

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

function getMetadataString(metadata: Record<string, unknown>) {
  return JSON.stringify(metadata, null, 2)
}

export default async function SentryEventDetailPage({
  params,
}: {
  params: Promise<{ issueId: string; sentryEventId: string }>
}) {
  await requireOpsSession()

  const { issueId, sentryEventId } = await params
  const event = await getSentryEventById(sentryEventId)

  if (!event || event.issue_id !== issueId) notFound()

  return (
    <main className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <Link
            href={`/sentry/${encodeURIComponent(issueId)}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 transition hover:text-zinc-950"
          >
            <ArrowLeft className="size-4" />
            Sentry 이슈
          </Link>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-500">Sentry 수신 로그</p>
              <h1 className="mt-1 break-all text-2xl font-semibold tracking-normal text-zinc-950">
                {event.event_id ?? event.id}
              </h1>
            </div>
            {event.web_url ? (
              <a
                href={event.web_url}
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

      <div className="mx-auto max-w-5xl px-6 py-8">
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">수신 시간</p>
            <p className="mt-2 text-base font-semibold text-zinc-950">{formatDate(event.received_at)}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">레벨</p>
            <p className="mt-2 text-base font-semibold text-zinc-950">{event.level ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">이슈 ID</p>
            <p className="mt-2 break-all text-base font-semibold text-zinc-950">{event.issue_id ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <p className="text-sm font-medium text-zinc-500">환경</p>
            <p className="mt-2 text-base font-semibold text-zinc-950">{event.environment ?? '-'}</p>
          </div>
        </section>

        <section className="mt-6 rounded-lg border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">Metadata</h2>
          </div>
          <pre className="max-h-[560px] overflow-auto p-5 text-sm leading-6 text-zinc-800">
            {getMetadataString(event.metadata)}
          </pre>
        </section>
      </div>
    </main>
  )
}
