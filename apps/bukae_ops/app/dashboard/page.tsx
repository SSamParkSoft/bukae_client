import { Activity, AlertTriangle, CheckCircle2, CircleSlash, Rocket } from 'lucide-react'
import Link from 'next/link'
import { AutoRefresh } from '@/components/AutoRefresh'
import { SignOutButton } from '@/components/SignOutButton'
import { requireOpsSession } from '@/lib/auth/session'
import { getOpsEventUserEmail } from '@/lib/ops/eventMetadata'
import { getOpsDashboardData } from '@/lib/ops/events'
import type { OpsEventRow, SentryEventRow } from '@/lib/ops/types'
import { getLatestProductionDeployment } from '@/lib/vercel/deployments'

export const dynamic = 'force-dynamic'

function formatDate(value: string | null): string {
  if (!value) return '-'

  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function StatCard({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: number | string
  tone?: 'neutral' | 'good' | 'bad'
}) {
  const toneClass = {
    neutral: 'border-zinc-200 bg-white',
    good: 'border-emerald-200 bg-emerald-50',
    bad: 'border-red-200 bg-red-50',
  }[tone]

  return (
    <div className={`rounded-lg border p-5 ${toneClass}`}>
      <p className="text-sm font-medium text-zinc-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-normal text-zinc-950">{value}</p>
    </div>
  )
}

interface ProjectEventSummary {
  key: string
  latestEventId: string
  latestCreatedAt: string
  projectId: string | null
  userEmail: string | null
  status: string | null
  logCount: number
}

function summarizeProjectEvents(events: OpsEventRow[]): ProjectEventSummary[] {
  const summaryByKey = new Map<string, ProjectEventSummary>()

  events.forEach((event) => {
    const key = event.project_id ? `project:${event.project_id}` : `event:${event.id}`
    const existing = summaryByKey.get(key)

    if (existing) {
      existing.logCount += 1
      return
    }

    summaryByKey.set(key, {
      key,
      latestEventId: event.id,
      latestCreatedAt: event.created_at,
      projectId: event.project_id,
      userEmail: getOpsEventUserEmail(event),
      status: event.status,
      logCount: 1,
    })
  })

  return Array.from(summaryByKey.values()).slice(0, 20)
}

function EventTable({ events }: { events: OpsEventRow[] }) {
  if (events.length === 0) {
    return <p className="px-5 py-8 text-sm text-zinc-500">최근 이벤트가 없습니다.</p>
  }

  const summaries = summarizeProjectEvents(events)

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
          <tr>
            <th className="px-5 py-3 font-medium">시간</th>
            <th className="px-5 py-3 font-medium">프로젝트 ID</th>
            <th className="px-5 py-3 font-medium">사용자</th>
            <th className="px-5 py-3 font-medium">상태</th>
            <th className="px-5 py-3 font-medium">로그</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {summaries.map((summary) => {
            const href = summary.projectId
              ? `/projects/${encodeURIComponent(summary.projectId)}`
              : `/events/${summary.latestEventId}`

            return (
              <tr key={summary.key} className="transition hover:bg-zinc-50">
                <td className="px-5 py-3 text-zinc-500">
                  <Link href={href} className="block">
                    {formatDate(summary.latestCreatedAt)}
                  </Link>
                </td>
                <td className="px-5 py-3 font-medium text-zinc-950">
                  <Link href={href} className="block">
                    {summary.projectId ?? '-'}
                  </Link>
                </td>
                <td className="px-5 py-3 text-zinc-600">
                  <Link href={href} className="block">
                    {summary.userEmail ?? '-'}
                  </Link>
                </td>
                <td className="px-5 py-3 text-zinc-600">
                  <Link href={href} className="block">
                    {summary.status ?? '-'}
                  </Link>
                </td>
                <td className="px-5 py-3 text-zinc-600">
                  <Link href={href} className="block">
                    {summary.logCount}
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function SentryTable({ events }: { events: SentryEventRow[] }) {
  if (events.length === 0) {
    return <p className="px-5 py-8 text-sm text-zinc-500">수신된 Sentry 이벤트가 없습니다.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
          <tr>
            <th className="px-5 py-3 font-medium">시간</th>
            <th className="px-5 py-3 font-medium">이슈 ID</th>
            <th className="px-5 py-3 font-medium">이벤트 ID</th>
            <th className="px-5 py-3 font-medium">레벨</th>
            <th className="px-5 py-3 font-medium">환경</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {events.map((event) => {
            const issueHref = event.issue_id
              ? `/sentry/${encodeURIComponent(event.issue_id)}`
              : null

            return (
              <tr key={event.id} className="transition hover:bg-zinc-50">
                <td className="px-5 py-3 text-zinc-500">
                  {issueHref ? (
                    <Link href={issueHref} className="block">
                      {formatDate(event.received_at)}
                    </Link>
                  ) : (
                    formatDate(event.received_at)
                  )}
                </td>
                <td className="px-5 py-3 font-medium text-zinc-950">
                  {issueHref ? (
                    <Link href={issueHref} className="block">
                      {event.issue_id}
                    </Link>
                  ) : (
                    event.issue_id ?? '-'
                  )}
                </td>
                <td className="px-5 py-3 text-zinc-600">
                  {issueHref ? (
                    <Link href={issueHref} className="block">
                      {event.event_id ?? '-'}
                    </Link>
                  ) : (
                    event.event_id ?? '-'
                  )}
                </td>
                <td className="px-5 py-3 text-zinc-600">
                  {issueHref ? (
                    <Link href={issueHref} className="block">
                      {event.level ?? '-'}
                    </Link>
                  ) : (
                    event.level ?? '-'
                  )}
                </td>
                <td className="px-5 py-3 text-zinc-600">
                  {issueHref ? (
                    <Link href={issueHref} className="block">
                      {event.environment ?? '-'}
                    </Link>
                  ) : (
                    event.environment ?? '-'
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default async function DashboardPage() {
  const session = await requireOpsSession()
  const [dashboard, deployment] = await Promise.all([
    getOpsDashboardData(),
    getLatestProductionDeployment(),
  ])

  return (
    <main className="min-h-screen bg-zinc-50">
      <AutoRefresh />
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-sm font-medium text-zinc-500">Bukae Ops</p>
            <h1 className="text-xl font-semibold tracking-normal text-zinc-950">운영 대시보드</h1>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-zinc-500">{session.user?.email}</p>
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="오늘 분석 시작" value={dashboard.counts.analysis_started ?? 0} />
          <StatCard label="오늘 분석 완료" value={dashboard.counts.analysis_completed ?? 0} tone="good" />
          <StatCard label="오늘 분석 실패" value={dashboard.counts.analysis_failed ?? 0} tone="bad" />
          <StatCard label="오늘 생성 실패" value={dashboard.counts.generation_failed ?? 0} tone="bad" />
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2 text-zinc-500">
              <CheckCircle2 className="size-4" />
              <p className="text-sm font-medium">기획 완료</p>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-normal text-zinc-950">
              {dashboard.counts.planning_completed ?? 0}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2 text-zinc-500">
              <Activity className="size-4" />
              <p className="text-sm font-medium">생성 완료</p>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-normal text-zinc-950">
              {dashboard.counts.generation_completed ?? 0}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2 text-zinc-500">
              <Rocket className="size-4" />
              <p className="text-sm font-medium">Production 배포</p>
            </div>
            <p className="mt-3 text-lg font-semibold tracking-normal text-zinc-950">
              {deployment?.state ?? '연동 대기'}
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              {deployment?.createdAt ? formatDate(deployment.createdAt) : 'Vercel env 설정 후 표시됩니다.'}
            </p>
          </div>
        </section>

        <section className="mt-8 rounded-lg border border-zinc-200 bg-white">
          <div className="flex items-center gap-2 border-b border-zinc-200 px-5 py-4">
            <AlertTriangle className="size-4 text-red-500" />
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">최근 실패 이벤트</h2>
          </div>
          <EventTable events={dashboard.recentFailures} />
        </section>

        <section className="mt-8 rounded-lg border border-zinc-200 bg-white">
          <div className="flex items-center gap-2 border-b border-zinc-200 px-5 py-4">
            <CircleSlash className="size-4 text-zinc-500" />
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">최근 Sentry 이벤트</h2>
          </div>
          <SentryTable events={dashboard.recentSentryEvents} />
        </section>

        <section className="mt-8 rounded-lg border border-zinc-200 bg-white">
          <div className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-base font-semibold tracking-normal text-zinc-950">최근 운영 이벤트</h2>
          </div>
          <EventTable events={dashboard.recentEvents} />
        </section>
      </div>
    </main>
  )
}
