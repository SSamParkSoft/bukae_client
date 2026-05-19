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
      description="flow와 step별 started 대비 성공/실패/차단 비율, 이전 단계 대비 이탈률을 확인합니다."
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {dashboard.flowDropoff.funnels.map((funnel) => (
          <div key={funnel.flow} className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/55">{funnel.label}</p>
            <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{funnel.started}</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-white/60">
              <span className="text-emerald-200">성공 {funnel.successRate}%</span>
              <span className="text-red-200">실패 {funnel.failureRate}%</span>
              <span>차단 {funnel.blocked}</span>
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
