import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { EventGroupTable } from '../_components/DashboardSectionTables'
import { PaginationControls, paginateItems, resolvePage } from '../_components/Pagination'

export const dynamic = 'force-dynamic'

export default async function RecentOperationalEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  await requireOpsSession()

  const { page } = await searchParams
  const dashboard = await getOpsDashboardViewModel()
  const paginated = paginateItems(dashboard.recentEventGroups, resolvePage(page))

  return (
    <DashboardPageFrame
      title="Recent Operational Events"
      description="사용자와 프로젝트 기준으로 묶은 최근 운영 이벤트 전체 목록입니다."
    >
      <SectionPanel title="최근 운영 이벤트 그룹">
        <EventGroupTable groups={paginated.items} />
        <PaginationControls
          basePath="/dashboard/recent-events"
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
        />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
