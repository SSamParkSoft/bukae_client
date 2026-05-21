import Link from 'next/link'
import { requireOpsSession } from '@/lib/auth/session'
import { getProjectTimeline } from '@/lib/ops/timeline'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { TimelineTable } from '../_components/TimelineTable'

export const dynamic = 'force-dynamic'

function getProjectId(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string | string[] }>
}) {
  await requireOpsSession()

  const { projectId: projectIdParam } = await searchParams
  const projectId = getProjectId(projectIdParam)
  const timeline = projectId ? await getProjectTimeline(projectId) : []

  return (
    <DashboardPageFrame
      title="프로젝트 타임라인"
      description="프로젝트 ID 기준으로 운영 이벤트, 사용자 행동, Sentry 오류를 시간순으로 확인합니다."
    >
      {!projectId ? (
        <SectionPanel title="프로젝트 ID가 필요합니다">
          <div className="p-5 text-sm text-white/60">
            <p>URL에 projectId를 붙여서 확인하세요.</p>
            <p className="mt-2 font-mono text-xs text-white/45">
              /dashboard/timeline?projectId=...
            </p>
            <Link href="/dashboard/recent-events" className="mt-4 inline-flex text-sky-300 hover:text-sky-100">
              최근 운영 이벤트에서 프로젝트 선택
            </Link>
          </div>
        </SectionPanel>
      ) : (
        <SectionPanel title={`연결 타임라인: ${projectId}`}>
          <TimelineTable items={timeline} />
        </SectionPanel>
      )}
    </DashboardPageFrame>
  )
}
