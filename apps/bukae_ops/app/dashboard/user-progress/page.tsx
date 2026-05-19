import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { ProgressTable } from '../_components/DashboardSectionTables'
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
  const paginated = paginateItems(dashboard.userProgress, resolvePage(page))

  return (
    <DashboardPageFrame
      title="User Progress"
      description="사용자별 마지막 성공 단계와 마지막 실패 단계를 전체 목록으로 확인합니다."
    >
      <SectionPanel title="사용자별 진행 상황">
        <ProgressTable rows={paginated.items} />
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
