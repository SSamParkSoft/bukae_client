import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { ErrorPriorityTable } from '../_components/DashboardSectionTables'
import { PaginationControls, paginateItems, resolvePage } from '../_components/Pagination'

export const dynamic = 'force-dynamic'

export default async function ErrorPriorityPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  await requireOpsSession()

  const { page } = await searchParams
  const dashboard = await getOpsDashboardViewModel()
  const paginated = paginateItems(dashboard.errorPriorities, resolvePage(page))

  return (
    <DashboardPageFrame
      title="Error Priority"
      description="영향받은 사용자와 발생 횟수 기준으로 먼저 볼 에러를 정렬합니다."
    >
      <SectionPanel title="에러 우선순위">
        <ErrorPriorityTable rows={paginated.items} />
        <PaginationControls
          basePath="/dashboard/error-priority"
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
        />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
