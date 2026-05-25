import Link from 'next/link'
import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

function Metric({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: number | string
  tone?: 'neutral' | 'bad' | 'warn'
}) {
  const toneClass = {
    neutral: 'border-white/10 bg-white/6',
    bad: 'border-red-400/30 bg-red-400/10',
    warn: 'border-amber-400/30 bg-amber-400/10',
  }[tone]

  return (
    <div className={`rounded-lg border p-5 ${toneClass}`}>
      <p className="text-sm font-medium text-white/55">{label}</p>
      <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{value}</p>
    </div>
  )
}

export default async function DashboardOverviewPage() {
  await requireOpsSession()

  const dashboard = await getOpsDashboardViewModel()

  return (
    <DashboardPageFrame
      title="Overview"
      description="오늘과 최근 7일 기준으로 먼저 봐야 할 운영 지표를 모아 봅니다."
    >
      <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="전체 운영 이벤트" value={dashboard.overview.totalEvents} />
        <Metric label="실패 이벤트" value={dashboard.overview.failedEvents} tone="bad" />
        <Metric label="영향받은 사용자" value={dashboard.overview.affectedUsers} tone="warn" />
        <Metric label="영향받은 프로젝트" value={dashboard.overview.affectedProjects} tone="warn" />
        <Metric label="신규 Sentry issue" value={dashboard.overview.newSentryIssues} tone="bad" />
        <Metric label="최다 실패 단계" value={dashboard.overview.mostFailedStage} tone="bad" />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <SectionPanel title="최근 심각 이벤트">
          <div className="min-h-40 p-5 text-sm text-white/65">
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
        </SectionPanel>

        <SectionPanel title="실패 급증 단계">
          <div className="min-h-40 p-5">
            <p className="text-lg font-semibold tracking-normal text-white">
              {dashboard.overview.risingFailureStage}
            </p>
          </div>
        </SectionPanel>
      </div>

      <div className="mt-8">
        <SectionPanel title="플로우 진행률">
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
        </SectionPanel>
      </div>
    </DashboardPageFrame>
  )
}
