import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { LatestSentryIssueList, SentryIssueTable } from '../_components/DashboardSectionTables'
import { PaginationControls, paginateItems, resolvePage } from '../_components/Pagination'

export const dynamic = 'force-dynamic'

export default async function SentryIssuesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  await requireOpsSession()

  const { page } = await searchParams
  const dashboard = await getOpsDashboardViewModel()
  const paginated = paginateItems(dashboard.sentryIssues, resolvePage(page))

  return (
    <DashboardPageFrame
      title="Sentry Issues"
      description="Sentry issue를 운영 이벤트의 flow, step, 영향 사용자 기준으로 묶어 봅니다."
    >
      <SectionPanel title="최신 Sentry 이슈">
        <LatestSentryIssueList rows={dashboard.latestSentryIssues.slice(0, 15)} />
      </SectionPanel>

      <div className="mt-8" />

      <SectionPanel title="Sentry issue 우선순위">
        <SentryIssueTable rows={paginated.items} />
        <PaginationControls
          basePath="/dashboard/sentry-issues"
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
        />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
