import { notFound } from 'next/navigation'
import { requireOpsSession } from '@/lib/auth/session'
import { getUserProjectSummaries } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../../_components/DashboardLayout'
import { UserProjectTable } from '../../_components/DashboardSectionTables'

export const dynamic = 'force-dynamic'

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ userEmail: string }>
}) {
  await requireOpsSession()

  const { userEmail: encodedEmail } = await params
  const userEmail = decodeURIComponent(encodedEmail)

  const projects = await getUserProjectSummaries(userEmail)

  if (projects.length === 0) notFound()

  const succeededCount = projects.filter((p) => p.hasSucceeded).length
  const failedCount = projects.filter((p) => p.hasFailed && !p.hasSucceeded).length

  return (
    <DashboardPageFrame
      title={userEmail}
      description={`프로젝트 ${projects.length}개 · 완료 ${succeededCount}개 · 실패 ${failedCount}개`}
    >
      <SectionPanel title="프로젝트 목록">
        <UserProjectTable rows={projects} />
      </SectionPanel>
    </DashboardPageFrame>
  )
}
