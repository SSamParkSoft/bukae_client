import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { UserSummaryTable } from '../_components/DashboardSectionTables'
import { PaginationControls, paginateItems, resolvePage } from '../_components/Pagination'

export const dynamic = 'force-dynamic'

export default async function UserProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  await requireOpsSession()

  const { page } = await searchParams
  const dashboard = await getOpsDashboardViewModel()
  const paginated = paginateItems(dashboard.userSummaries, resolvePage(page))

  return (
    <DashboardPageFrame
      title="사용자 진행 현황"
      description="사용자별 프로젝트 수, 성공/실패 현황, 신규 여부를 확인합니다. 사용자를 클릭하면 프로젝트별 상세 내용을 볼 수 있습니다."
    >
      <SectionPanel title="사용자 목록">
        <UserSummaryTable rows={paginated.items} />
        <PaginationControls
          basePath="/dashboard/user-progress"
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
        />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
