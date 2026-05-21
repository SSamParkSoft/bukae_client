import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { getOpsEventUserEmail } from '@/lib/ops/eventMetadata'
import { getOpsEventById } from '@/lib/ops/events'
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

function getMetadataString(metadata: Record<string, unknown>) {
  return JSON.stringify(metadata, null, 2)
}

function getProjectAnalysisUrl(projectId: string | null): string | null {
  if (!projectId) return null

  return `/analysis?projectId=${encodeURIComponent(projectId)}`
}

export default async function OpsEventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const session = await requireOpsSession()

  const { eventId } = await params
  const event = await getOpsEventById(eventId)

  if (!event) notFound()

  const projectAnalysisUrl = getProjectAnalysisUrl(event.project_id)
  const userEmail = getOpsEventUserEmail(event)

  return (
    <OpsShell userEmail={session.user?.email}>
      <header className="border-b border-white/10 bg-[#10161d]">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-medium text-white/60 transition hover:text-white"
          >
            <ArrowLeft className="size-4" />
            대시보드
          </Link>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-white/50">운영 이벤트</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-normal text-white">
                {event.event_name}
              </h1>
            </div>
            {projectAnalysisUrl ? (
              <a
                href={projectAnalysisUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-white/15 px-3 text-sm font-medium text-white/75 transition hover:bg-white/10"
              >
                분석 화면 열기
                <ExternalLink className="size-4" />
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8">
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">시간</p>
            <p className="mt-2 text-base font-semibold text-white">{formatDate(event.created_at)}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">상태</p>
            <p className="mt-2 text-base font-semibold text-white">{event.status ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">프로젝트 ID</p>
            <p className="mt-2 break-all text-base font-semibold text-white">{event.project_id ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">사용자</p>
            <p className="mt-2 break-all text-base font-semibold text-white">{userEmail ?? '-'}</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/50">소스</p>
            <p className="mt-2 text-base font-semibold text-white">{event.source ?? '-'}</p>
          </div>
        </section>

        <section className="mt-6 rounded-lg border border-white/10 bg-white/6">
          <div className="border-b border-white/10 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-white">Metadata</h2>
          </div>
          <pre className="max-h-[560px] overflow-auto p-5 text-sm leading-6 text-white/75">
            {getMetadataString(event.metadata)}
          </pre>
        </section>
      </div>
    </OpsShell>
  )
}
