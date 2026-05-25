import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Gauge,
} from 'lucide-react'
import Link from 'next/link'
import { AutoRefresh } from '@/components/AutoRefresh'
import { requireOpsSession } from '@/lib/auth/session'
import { createOpsDashboardViewModel, resolveOpsFlowDropoffPeriod } from '@/lib/ops/dashboardViewModel'
import { getOpsDashboardData } from '@/lib/ops/events'
import {
  EventGroupTable,
  LatestSentryIssueList,
} from './_components/DashboardSectionTables'
import { OpsShell } from './_components/OpsSidebar'
import { getLatestProductionDeployment } from '@/lib/vercel/deployments'
import { getVercelDrainIngestionSummary } from '@/lib/ops/vercelDrains'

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
  href,
}: {
  label: string
  value: number | string
  tone?: 'neutral' | 'good' | 'bad' | 'warn'
  href?: string
}) {
  const toneClass = {
    neutral: 'border-white/10 bg-white/6',
    good: 'border-emerald-400/30 bg-emerald-400/10',
    bad: 'border-red-400/30 bg-red-400/10',
    warn: 'border-amber-400/30 bg-amber-400/10',
  }[tone]

  const content = (
    <div className={`rounded-lg border p-5 ${toneClass}`}>
      <p className="text-sm font-medium text-white/55">{label}</p>
      <p className={`mt-3 font-semibold tracking-normal text-white ${
        typeof value === 'number' ? 'text-2xl' : 'break-words text-base leading-6'
      }`}>
        {value}
      </p>
    </div>
  )

  return href ? <Link href={href} className="block transition hover:-translate-y-0.5">{content}</Link> : content
}

function Panel({
  title,
  icon,
  children,
  href,
}: {
  title: string
  icon?: React.ReactNode
  children: React.ReactNode
  href?: string
}) {
  return (
    <section className="rounded-lg border border-white/10 bg-white/6">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-semibold tracking-normal text-white">{title}</h2>
        </div>
        {href ? (
          <Link href={href} className="text-sm font-medium text-white/55 transition hover:text-white">
            전체 보기
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  )
}

function getProjectOverviewCards(dashboard: ReturnType<typeof createOpsDashboardViewModel>) {
  const projects = dashboard.projectProgress.filter((project) => project.projectId)
  const succeededProjects = projects.filter((project) =>
    project.progress.some((item) => item.succeeded)
  )
  const failedProjects = projects.filter((project) =>
    project.progress.some((item) => item.failed)
  )
  const activeProjects = projects.filter((project) =>
    !succeededProjects.includes(project) && !failedProjects.includes(project)
  )

  return {
    totalProjects: projects.length,
    succeededProjects: succeededProjects.length,
    failedProjects: failedProjects.length,
    activeProjects: activeProjects.length,
  }
}

export default async function DashboardPage() {
  const session = await requireOpsSession()
  const [dashboardData, deployment, vercelDrains] = await Promise.all([
    getOpsDashboardData(),
    getLatestProductionDeployment(),
    getVercelDrainIngestionSummary(),
  ])
  const dashboard = createOpsDashboardViewModel({
    events: dashboardData.dashboardEvents,
    sentryEvents: dashboardData.recentSentryEvents,
    deployment,
    flowDropoffPeriod: resolveOpsFlowDropoffPeriod('7d'),
  })
  const projectOverview = getProjectOverviewCards(dashboard)

  return (
    <OpsShell userEmail={session.user?.email}>
      <header className="border-b border-white/10 bg-[#10161d]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-sm font-medium text-white/50">운영 대시보드</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-normal text-white">개요</h1>
            <p className="mt-2 text-sm text-white/50">지금 확인해야 할 운영 상태와 최신 이슈만 모아 봅니다.</p>
          </div>
          <AutoRefresh loadedAtLabel={dashboard.loadedAtLabel} />
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="프로덕션 배포"
            value={deployment?.createdAt ? `${deployment.state ?? '상태 없음'} · ${formatDate(deployment.createdAt)}` : '연동 대기'}
            href="/dashboard/deploy-health"
          />
          <StatCard label="전체 운영 이벤트" value={dashboard.overview.totalEvents} href="/dashboard/recent-events" />
          <StatCard label="실패 이벤트" value={dashboard.overview.failedEvents} tone="bad" href="/dashboard/error-priority" />
          <StatCard label="중복 제외 프로젝트" value={projectOverview.totalProjects} href="/dashboard/user-progress" />
          <StatCard label="성공한 프로젝트" value={projectOverview.succeededProjects} tone="good" href="/dashboard/user-progress" />
          <StatCard label="실패한 프로젝트" value={projectOverview.failedProjects} tone="bad" href="/dashboard/user-progress" />
          <StatCard label="진행 중 프로젝트" value={projectOverview.activeProjects} tone="warn" href="/dashboard/user-progress" />
          <StatCard label="영향받은 사용자" value={dashboard.overview.affectedUsers} tone="warn" href="/dashboard/user-progress" />
          <StatCard label="신규 Sentry issue" value={dashboard.overview.newSentryIssues} tone="bad" href="/dashboard/sentry-issues" />
          <StatCard label="Vercel 수신" value={vercelDrains.analyticsEventsToday + vercelDrains.speedMetricsToday} href="/dashboard/vercel" />
          <StatCard label="배포 후 실패 이벤트" value={dashboard.deployHealth?.errorCountAfter ?? '-'} tone="bad" href="/dashboard/deploy-health" />
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <Panel title="최근 심각 이벤트" icon={<AlertTriangle className="size-4 text-red-300" />} href="/dashboard/overview">
            <div className="min-h-32 p-5 text-sm text-white/65">
              {dashboard.overview.recentSevereEvent ? (
                <>
                  <p className="font-semibold text-white">
                    {dashboard.overview.recentSevereEvent.flowLabel} / {dashboard.overview.recentSevereEvent.stepLabel}
                  </p>
                  <p className="mt-2">
                    {dashboard.overview.recentSevereEvent.userEmail ?? '-'} · {dashboard.overview.recentSevereEvent.projectId ?? '-'}
                  </p>
                  <p className="mt-2 text-red-200">
                    {dashboard.overview.recentSevereEvent.issues[0]?.label ?? '-'}
                  </p>
                </>
              ) : (
                <p>최근 심각 이벤트가 없습니다.</p>
              )}
            </div>
          </Panel>
          <Panel title="실패 급증 단계" icon={<BarChart3 className="size-4 text-amber-300" />} href="/dashboard/overview">
            <div className="min-h-32 p-5">
              <p className="text-lg font-semibold tracking-normal text-white">
                {dashboard.overview.risingFailureStage}
              </p>
            </div>
          </Panel>
          <Panel title="플로우 진행률" icon={<CheckCircle2 className="size-4 text-emerald-300" />} href="/dashboard/overview">
            <div className="divide-y divide-white/10">
              {dashboard.overview.flowProgress.map((item) => (
                <div key={item.flow} className="grid grid-cols-[1fr_auto_auto_auto] gap-3 px-5 py-3 text-sm text-white/60">
                  <span className="font-medium text-white">{item.label}</span>
                  <Link href={item.reachedHref} className="rounded px-2 py-1 transition hover:bg-white/10 hover:text-white">
                    총 개수 {item.reached}
                  </Link>
                  <Link href={item.succeededHref} className="rounded px-2 py-1 text-emerald-200 transition hover:bg-emerald-400/10">
                    성공 {item.succeeded}
                  </Link>
                  <Link href={item.failedHref} className="rounded px-2 py-1 text-red-200 transition hover:bg-red-400/10">
                    실패 {item.failed}
                  </Link>
                </div>
              ))}
            </div>
          </Panel>
        </section>

        <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(420px,0.8fr)]">
          <Panel title="최신 Sentry 이슈" icon={<AlertTriangle className="size-4 text-red-300" />} href="/dashboard/sentry-issues">
            <LatestSentryIssueList rows={dashboard.latestSentryIssues.slice(0, 8)} />
          </Panel>

          <div className="space-y-8">
            <Panel title="최근 운영 이벤트" href="/dashboard/recent-events">
              <EventGroupTable groups={dashboard.recentEventGroups.slice(0, 5)} />
            </Panel>

            <Panel title="Vercel 사용/성능 지표" icon={<Gauge className="size-4 text-emerald-300" />} href="/dashboard/vercel">
              <div className="grid gap-px bg-white/10 sm:grid-cols-2">
                {[
                  ['오늘 Analytics', vercelDrains.analyticsEventsToday],
                  ['오늘 Speed 지표', vercelDrains.speedMetricsToday],
                  ['대상 앱', 'bukae-analyze'],
                  ['수집 범위', 'Web + Speed'],
                ].map(([label, value]) => (
                  <div key={label} className="min-h-20 bg-[#10161d] p-5">
                    <p className="text-sm text-white/50">{label}</p>
                    <p className="mt-2 text-lg font-semibold tracking-normal text-white">{value}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </OpsShell>
  )
}
