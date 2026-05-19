import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { UxBlockerTable } from '../_components/DashboardSectionTables'
import { PaginationControls, paginateItems, resolvePage } from '../_components/Pagination'

export const dynamic = 'force-dynamic'

export default async function UxBlockersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  await requireOpsSession()

  const { page } = await searchParams
  const dashboard = await getOpsDashboardViewModel()
  const paginated = paginateItems(dashboard.uxBlockers, resolvePage(page))

  return (
    <DashboardPageFrame
      title="UX Blockers"
      description="에러로만 보기 어려운 반복 검증 실패, 시작 후 미완료, 같은 단계 재진입 같은 사용성 병목 후보를 봅니다."
    >
      <SectionPanel title="UX blocker 후보">
        <UxBlockerTable rows={paginated.items} />
        <PaginationControls
          basePath="/dashboard/ux-blockers"
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
        />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
