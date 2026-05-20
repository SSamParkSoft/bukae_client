import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireOpsSession } from '@/lib/auth/session'
import { createOpsEventViewModels } from '@/lib/ops/dashboardViewModel'
import { getOpsDashboardData } from '@/lib/ops/events'
import { DashboardPageFrame, SectionPanel } from '../../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export default async function ErrorDetailPage({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  await requireOpsSession()

  const { code: encodedCode } = await params
  const code = decodeURIComponent(encodedCode)

  const dashboardData = await getOpsDashboardData()
  const allEvents = createOpsEventViewModels(dashboardData.dashboardEvents)
    .filter((e) => e.step !== 'mobile_pc_handoff')

  const affectedEvents = allEvents.filter((e) =>
    e.issues.some((issue) => issue.code === code)
  )

  if (affectedEvents.length === 0) notFound()

  const errorLabel = affectedEvents[0].issues.find((i) => i.code === code)?.label ?? code

  // 프로젝트별 그룹
  const projectGroups = new Map<string, typeof affectedEvents>()
  const noProjectEvents: typeof affectedEvents = []

  affectedEvents.forEach((event) => {
    if (event.projectId) {
      projectGroups.set(event.projectId, [...(projectGroups.get(event.projectId) ?? []), event])
    } else {
      noProjectEvents.push(event)
    }
  })

  const projectList = Array.from(projectGroups.entries())
    .map(([projectId, events]) => ({
      projectId,
      count: events.length,
      userEmail: events[0].userEmail,
      latestAt: events.reduce((a, b) => a.createdAt > b.createdAt ? a : b).createdAt,
      latestAtLabel: events.reduce((a, b) => a.createdAt > b.createdAt ? a : b).createdAtLabel,
      events,
    }))
    .sort((a, b) => b.latestAt.localeCompare(a.latestAt))

  const affectedUsers = new Set(affectedEvents.map((e) => e.userEmail).filter(Boolean)).size

  return (
    <DashboardPageFrame
      title={`에러: ${code}`}
      description={`${errorLabel} — 총 ${affectedEvents.length}건, ${projectList.length}개 프로젝트, ${affectedUsers}명 사용자`}
    >
      <div className="space-y-6">
        <SectionPanel title="영향받은 프로젝트">
          {projectList.length === 0 ? (
            <p className="px-5 py-8 text-sm text-white/50">프로젝트 ID가 연결된 이벤트가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                  <tr>
                    <th className="px-5 py-3 font-medium">프로젝트 ID</th>
                    <th className="px-5 py-3 font-medium">사용자</th>
                    <th className="px-5 py-3 font-medium">발생 횟수</th>
                    <th className="px-5 py-3 font-medium">최근 발생</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {projectList.map(({ projectId, userEmail, count, latestAtLabel }) => (
                    <tr key={projectId} className="transition hover:bg-white/4">
                      <td className="px-5 py-3 font-medium">
                        <Link href={`/projects/${encodeURIComponent(projectId)}`} className="text-sky-300 hover:underline">
                          {projectId}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-white/65">
                        {userEmail ? (
                          <Link href={`/dashboard/user-progress/${encodeURIComponent(userEmail)}`} className="hover:underline">
                            {userEmail}
                          </Link>
                        ) : '-'}
                      </td>
                      <td className="px-5 py-3 text-red-300">{count}</td>
                      <td className="px-5 py-3 text-white/50">{latestAtLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionPanel>

        <SectionPanel title="전체 이벤트 로그">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
              <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                <tr>
                  <th className="px-5 py-3 font-medium">시간</th>
                  <th className="px-5 py-3 font-medium">이벤트</th>
                  <th className="px-5 py-3 font-medium">사용자</th>
                  <th className="px-5 py-3 font-medium">프로젝트 ID</th>
                  <th className="px-5 py-3 font-medium">단계</th>
                  <th className="px-5 py-3 font-medium">감지된 문제</th>
                  <th className="px-5 py-3 font-medium">Sentry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {affectedEvents
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((event) => (
                    <tr key={event.id} className="transition hover:bg-white/4">
                      <td className="whitespace-nowrap px-5 py-3 text-white/50">
                        <Link href={`/events/${event.id}`} className="block">{formatDate(event.createdAt)}</Link>
                      </td>
                      <td className="px-5 py-3 font-medium text-white">
                        <Link href={`/events/${event.id}`} className="block">{event.eventName}</Link>
                      </td>
                      <td className="px-5 py-3 text-white/65">
                        {event.userEmail ? (
                          <Link href={`/dashboard/user-progress/${encodeURIComponent(event.userEmail)}`} className="hover:underline">
                            {event.userEmail}
                          </Link>
                        ) : '-'}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-white">
                        {event.projectId ? (
                          <Link href={`/projects/${encodeURIComponent(event.projectId)}`} className="hover:underline">
                            {event.projectId}
                          </Link>
                        ) : '-'}
                      </td>
                      <td className="px-5 py-3 text-white/65">
                        <Link
                          href={`/dashboard/flow-dropoff/detail?flow=${encodeURIComponent(event.flow)}&step=${encodeURIComponent(event.step)}`}
                          className="hover:underline"
                        >
                          {event.flowLabel} / {event.stepLabel}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {event.issues.map((issue) => (
                            <span
                              key={`${event.id}:${issue.code}`}
                              className="rounded border border-red-400/30 bg-red-400/10 px-2 py-0.5 text-xs text-red-200"
                            >
                              {issue.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        {event.sentryPermalink ? (
                          <a
                            href={event.sentryPermalink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-100"
                          >
                            issue <ExternalLink className="size-3" />
                          </a>
                        ) : '-'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </SectionPanel>
      </div>
    </DashboardPageFrame>
  )
}
