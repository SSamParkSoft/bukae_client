import { requireOpsSession } from '@/lib/auth/session'
import { createOpsDashboardViewModel } from '@/lib/ops/dashboardViewModel'
import { getOpsDashboardData } from '@/lib/ops/events'
import { getLatestProductionDeployment } from '@/lib/vercel/deployments'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { DeployHealthPanel } from '../_components/DashboardSectionTables'

export const dynamic = 'force-dynamic'

export default async function DeployHealthPage() {
  await requireOpsSession()

  const [dashboardData, deployment] = await Promise.all([
    getOpsDashboardData(),
    getLatestProductionDeployment(),
  ])
  const dashboard = createOpsDashboardViewModel({
    events: dashboardData.dashboardEvents,
    sentryEvents: dashboardData.recentSentryEvents,
    deployment,
  })

  return (
    <DashboardPageFrame
      title="Deploy Health"
      description="최신 Production 배포 시점을 기준으로 전후 오류와 신규 issue를 비교합니다."
    >
      <SectionPanel title="배포 이후 회귀 신호">
        <DeployHealthPanel value={dashboard.deployHealth} />
      </SectionPanel>
    </DashboardPageFrame>
  )
}

