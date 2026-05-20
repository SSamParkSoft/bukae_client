import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { FlowDropoffTable } from '../_components/DashboardSectionTables'

export const dynamic = 'force-dynamic'

export default async function FlowDropoffPage() {
  await requireOpsSession()

  const dashboard = await getOpsDashboardViewModel()

  return (
    <DashboardPageFrame
      title="Flow Drop-off"
      description="flow와 step별 도달 로그를 viewed, started, succeeded, failed, blocked, abandoned로 나눠 보고, viewed/started처럼 아직 종료되지 않은 상태는 미완료로 분리합니다."
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {dashboard.flowDropoff.funnels.map((funnel) => (
          <div key={funnel.flow} className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/55">{funnel.label}</p>
            <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{funnel.reached}</p>
            <p className="mt-1 text-xs text-white/45">도달 로그</p>
            <div className="mt-4 grid grid-cols-4 gap-2 text-xs text-white/60">
              <span className="text-emerald-200">성공 {funnel.successRate}%</span>
              <span className="text-red-200">실패 {funnel.failureRate}%</span>
              <span className="text-violet-200">이탈 {funnel.abandonedRate}%</span>
              <span className="text-sky-200">미완료 {funnel.incompleteRate}%</span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2 text-xs text-white/45">
              <span>viewed {funnel.viewed}</span>
              <span>started {funnel.started}</span>
              <span>blocked {funnel.blocked}</span>
              <span>abandoned {funnel.abandoned}</span>
              <span>failed {funnel.failed}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="mt-8">
        <SectionPanel title="단계별 이탈률">
          <FlowDropoffTable rows={dashboard.flowDropoff.steps} />
        </SectionPanel>
      </div>
    </DashboardPageFrame>
  )
}
