import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { UnknownErrorTable } from '../_components/DashboardSectionTables'
import { PaginationControls, paginateItems, resolvePage } from '../_components/Pagination'

export const dynamic = 'force-dynamic'

export default async function UnknownErrorsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  await requireOpsSession()

  const { page } = await searchParams
  const dashboard = await getOpsDashboardViewModel()
  const paginated = paginateItems(dashboard.unknownErrors, resolvePage(page))

  return (
    <DashboardPageFrame
      title="Unknown / Unclassified Errors"
      description="unknown, parse_error, missing_context, Failed to fetch류를 실제 운영 분류 코드로 승격하기 위한 후보 목록입니다."
    >
      <SectionPanel title="미분류 오류 후보">
        <UnknownErrorTable rows={paginated.items} />
        <PaginationControls
          basePath="/dashboard/unknown-errors"
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
        />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
