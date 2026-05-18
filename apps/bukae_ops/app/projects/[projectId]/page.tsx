import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { getOpsEventUserEmail } from '@/lib/ops/eventMetadata'
import { getOpsEventsByProjectId } from '@/lib/ops/events'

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

export default async function ProjectEventsPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  await requireOpsSession()

  const { projectId } = await params
  const events = await getOpsEventsByProjectId(projectId)

  if (events.length === 0) notFound()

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
          <div className="mt-4">
            <p className="text-sm font-medium text-zinc-500">프로젝트 이벤트</p>
            <h1 className="mt-1 break-all text-2xl font-semibold tracking-normal text-zinc-950">
              {projectId}
            </h1>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-8">
        <section className="rounded-lg border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">수신 로그</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-5 py-3 font-medium">시간</th>
                  <th className="px-5 py-3 font-medium">이벤트</th>
                  <th className="px-5 py-3 font-medium">사용자</th>
                  <th className="px-5 py-3 font-medium">소스</th>
                  <th className="px-5 py-3 font-medium">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {events.map((event) => (
                  <tr key={event.id} className="transition hover:bg-zinc-50">
                    <td className="px-5 py-3 text-zinc-500">
                      <Link href={`/events/${event.id}`} className="block">
                        {formatDate(event.created_at)}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-medium text-zinc-950">
                      <Link href={`/events/${event.id}`} className="block">
                        {event.event_name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
                      <Link href={`/events/${event.id}`} className="block">
                        {getOpsEventUserEmail(event) ?? '-'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
                      <Link href={`/events/${event.id}`} className="block">
                        {event.source ?? '-'}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">
                      <Link href={`/events/${event.id}`} className="block">
                        {event.status ?? '-'}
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
