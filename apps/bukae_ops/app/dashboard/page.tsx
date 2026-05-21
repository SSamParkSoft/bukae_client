import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CircleSlash,
  Database,
  Rocket,
  Smartphone,
  Users,
  ShieldAlert,
  CircleHelp,
  Gauge,
} from 'lucide-react'
import Link from 'next/link'
import { AutoRefresh } from '@/components/AutoRefresh'
import { SignOutButton } from '@/components/SignOutButton'
import { requireOpsSession } from '@/lib/auth/session'
import { createOpsDashboardViewModel, resolveOpsFlowDropoffPeriod } from '@/lib/ops/dashboardViewModel'
import { getOpsDashboardData } from '@/lib/ops/events'
import {
  DeployHealthPanel,
  ErrorPriorityTable,
  EventGroupTable,
  LatestSentryIssueList,
  UserSummaryTable,
  SentryIssueTable,
  UnknownErrorTable,
  UxBlockerTable,
} from './_components/DashboardSectionTables'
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
      <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{value}</p>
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

  return (
    <main className="min-h-screen bg-[#0b0f14] text-white">
      <header className="border-b border-white/10 bg-[#10161d]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <p className="text-sm font-medium text-white/50">Bukae Ops</p>
            <h1 className="text-xl font-semibold tracking-normal text-white">운영 이벤트 대시보드</h1>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-white/50">{session.user?.email}</p>
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <AutoRefresh loadedAtLabel={dashboard.loadedAtLabel} />
          <div className="rounded-lg border border-white/10 bg-white/6 px-4 py-3">
            <div className="flex items-center gap-2 text-white/55">
              <Rocket className="size-4" />
              <p className="text-sm font-medium">Production 배포</p>
            </div>
            <p className="mt-2 text-sm font-semibold tracking-normal text-white">
              {deployment?.state ?? '연동 대기'}
            </p>
            <p className="mt-1 text-xs text-white/45">
              {deployment?.createdAt ? formatDate(deployment.createdAt) : 'Vercel env 설정 후 표시됩니다.'}
            </p>
          </div>
        </div>

        <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="전체 운영 이벤트" value={dashboard.overview.totalEvents} href="/dashboard/recent-events" />
          <StatCard label="실패 이벤트" value={dashboard.overview.failedEvents} tone="bad" href="/dashboard/error-priority" />
          <StatCard label="영향받은 사용자" value={dashboard.overview.affectedUsers} tone="warn" href="/dashboard/user-progress" />
          <StatCard label="영향받은 프로젝트" value={dashboard.overview.affectedProjects} tone="warn" href="/dashboard/user-progress" />
          <StatCard label="신규 Sentry issue" value={dashboard.overview.newSentryIssues} tone="bad" href="/dashboard/sentry-issues" />
          <StatCard label="최다 실패 단계" value={dashboard.overview.mostFailedStage} tone="bad" href="/dashboard/overview" />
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
                  <span>도달 {item.reached}</span>
                  <span className="text-emerald-200">성공 {item.succeeded}</span>
                  <span className="text-red-200">실패 {item.failed}</span>
                </div>
              ))}
            </div>
          </Panel>
        </section>

        <div className="mt-8 space-y-8">
          <Panel title="최근 운영 이벤트" icon={<CircleSlash className="size-4 text-white/55" />} href="/dashboard/recent-events">
            <EventGroupTable groups={dashboard.recentEventGroups.slice(0, 10)} />
          </Panel>

          <Panel title="최신 Sentry 이슈" icon={<AlertTriangle className="size-4 text-red-300" />} href="/dashboard/sentry-issues">
            <LatestSentryIssueList rows={dashboard.latestSentryIssues.slice(0, 5)} />
          </Panel>

          <Panel title="Sentry 이슈 우선순위" icon={<AlertTriangle className="size-4 text-red-300" />} href="/dashboard/sentry-issues">
            <SentryIssueTable rows={dashboard.sentryIssues.slice(0, 10)} />
          </Panel>

          <Panel title="사용자 진행 현황" icon={<Users className="size-4 text-emerald-300" />} href="/dashboard/user-progress">
            <UserSummaryTable rows={dashboard.userSummaries.slice(0, 10)} />
          </Panel>

          <Panel title="오류 우선순위" icon={<AlertTriangle className="size-4 text-red-300" />} href="/dashboard/error-priority">
            <ErrorPriorityTable rows={dashboard.errorPriorities.slice(0, 10)} />
          </Panel>

          <Panel title="미분류 오류" icon={<CircleHelp className="size-4 text-amber-300" />} href="/dashboard/unknown-errors">
            <UnknownErrorTable rows={dashboard.unknownErrors.slice(0, 10)} />
          </Panel>

          <Panel title="플로우 이탈" icon={<BarChart3 className="size-4 text-amber-300" />} href="/dashboard/flow-dropoff?period=7d">
            <div className="grid gap-px bg-white/10 md:grid-cols-2 xl:grid-cols-4">
              {dashboard.flowDropoff.funnels.map((funnel) => (
                <div key={funnel.flow} className="min-h-24 bg-[#10161d] p-5">
                  <p className="text-sm text-white/50">{funnel.label}</p>
                  <p className="mt-2 text-lg font-semibold tracking-normal text-white">
                    도달 {funnel.reached}
                  </p>
                  <p className="mt-1 text-xs text-white/50">
                    성공 {funnel.successRate}% · 실패 {funnel.failureRate}% · 미완료 {funnel.incompleteRate}%
                  </p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="UX 병목" icon={<ShieldAlert className="size-4 text-amber-300" />} href="/dashboard/ux-blockers">
            <UxBlockerTable rows={dashboard.uxBlockers.slice(0, 10)} />
          </Panel>

          <Panel title="모바일 핸드오프" icon={<Smartphone className="size-4 text-sky-300" />} href="/dashboard/mobile-handoff">
            <div className="grid gap-px bg-white/10 md:grid-cols-3 xl:grid-cols-4">
              {[
                    ['모바일 방문', dashboard.mobileHandoff.totalVisits],
                    ['이탈', dashboard.mobileHandoff.abandoned],
                    ['공유 성공', dashboard.mobileHandoff.shareSucceeded],
                    ['PC 접근', dashboard.mobileHandoff.pcOpened],
                    ['PC 사용률', `${dashboard.mobileHandoff.pcUsageRate}%`],
                  ].map(([label, value]) => (
                <div key={label} className="min-h-20 bg-[#10161d] p-5">
                  <p className="text-sm text-white/50">{label}</p>
                  <p className="mt-2 text-lg font-semibold tracking-normal text-white">{value}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="배포 상태" icon={<Rocket className="size-4 text-sky-300" />} href="/dashboard/deploy-health">
            <DeployHealthPanel value={dashboard.deployHealth} />
          </Panel>

          <Panel title="데이터 품질 / 수집 상태" icon={<Database className="size-4 text-sky-300" />} href="/dashboard/ingestion-health">
            <div className="grid gap-px bg-white/10 md:grid-cols-3 xl:grid-cols-4">
              {[
                ['Vercel Analytics 수신', vercelDrains.analyticsEventsToday],
                ['Speed Insights 수신', vercelDrains.speedMetricsToday],
                ['Sentry webhook 수신', dashboard.ingestionHealth.sentryWebhookCount],
                ['Supabase insert 성공', dashboard.ingestionHealth.supabaseInsertSucceeded],
                ['Supabase insert 실패', dashboard.ingestionHealth.supabaseInsertFailed],
                ['skipped webhook', dashboard.ingestionHealth.skippedWebhookCount],
                ['unknown error category', `${dashboard.ingestionHealth.unknownErrorRatio}%`],
                ['projectId 누락', `${dashboard.ingestionHealth.missingProjectIdRatio}%`],
                ['userEmail 누락', `${dashboard.ingestionHealth.missingUserEmailRatio}%`],
                ['flow 누락', `${dashboard.ingestionHealth.missingFlowRatio}%`],
                ['step 누락', `${dashboard.ingestionHealth.missingStepRatio}%`],
                ['최근 7일 raw event', dashboard.ingestionHealth.rawEventCountLast7Days],
                ['summary 갱신', dashboard.ingestionHealth.summaryUpdatedAtLabel],
                ['cron cleanup', '-'],
              ].map(([label, value]) => (
                <div key={label} className="min-h-20 bg-[#10161d] p-5">
                  <p className="text-sm text-white/50">{label}</p>
                  <p className="mt-2 text-lg font-semibold tracking-normal text-white">{value}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Vercel 사용/성능 지표" icon={<Gauge className="size-4 text-emerald-300" />} href="/dashboard/vercel">
            <div className="grid gap-px bg-white/10 md:grid-cols-2 xl:grid-cols-4">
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
    </main>
  )
}
