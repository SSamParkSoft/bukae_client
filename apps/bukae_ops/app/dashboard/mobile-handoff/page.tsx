import type { OpsEventViewModel } from '@/lib/ops/dashboardViewModel'
import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

function StatGrid({ items }: { items: Array<{ label: string; value: number | string; tone?: 'neutral' | 'good' | 'bad' | 'warn' }> }) {
  const toneClass = {
    neutral: 'border-white/10 bg-white/6',
    good: 'border-emerald-400/30 bg-emerald-400/10',
    bad: 'border-red-400/30 bg-red-400/10',
    warn: 'border-amber-400/30 bg-amber-400/10',
  }

  return (
    <div className="grid gap-px bg-white/10 md:grid-cols-3 xl:grid-cols-4">
      {items.map(({ label, value, tone = 'neutral' }) => (
        <div key={label} className={`min-h-20 p-5 ${toneClass[tone]}`}>
          <p className="text-sm text-white/50">{label}</p>
          <p className="mt-2 text-lg font-semibold tracking-normal text-white">{value}</p>
        </div>
      ))}
    </div>
  )
}

const mobileEventLabels: Record<string, string> = {
  mobile_access_blocked: '모바일 접속 차단',
  mobile_access_abandoned: '모바일 공유 전 이탈',
  mobile_url_share_clicked: 'URL 공유',
  mobile_url_share_failed: 'URL 공유 실패',
  mobile_handoff_pc_opened: '모바일 -> PC',
}

function getDeviceLabel(event: OpsEventViewModel): string {
  if (event.deviceCategory === 'pc') return 'PC'
  if (event.deviceCategory === 'mobile') return '모바일'
  if (event.eventName === 'mobile_handoff_pc_opened') return 'PC'
  return '-'
}

function formatHandoffId(event: OpsEventViewModel): string {
  if (!event.handoffId) return '-'

  const shortId = event.handoffId.length > 12
    ? `${event.handoffId.slice(0, 8)}...`
    : event.handoffId

  if (event.eventName !== 'mobile_handoff_pc_opened' || event.handoffOpenCount === null) {
    return shortId
  }

  return event.handoffOpenCount > 1
    ? `${shortId} · 중복 ${event.handoffOpenCount}회`
    : `${shortId} · 최초`
}

export default async function MobileHandoffPage() {
  await requireOpsSession()

  const dashboard = await getOpsDashboardViewModel()
  const { mobileHandoff } = dashboard

  return (
    <DashboardPageFrame
      title="Mobile Handoff"
      description="모바일 접속자에게 PC URL을 카카오톡으로 전달하는 핸드오프 흐름을 모니터링합니다."
    >
      <div className="space-y-6">
        <SectionPanel title="핸드오프 지표">
          <StatGrid
            items={[
              { label: '모바일 방문 (다이얼로그 노출)', value: mobileHandoff.totalVisits },
              { label: '이탈 (공유 없이 떠남)', value: mobileHandoff.abandoned, tone: mobileHandoff.abandoned > 0 ? 'warn' : 'neutral' },
              { label: '이탈률', value: `${mobileHandoff.abandonRate}%`, tone: mobileHandoff.abandonRate > 50 ? 'bad' : 'neutral' },
              { label: '공유 시도', value: mobileHandoff.shareAttempts },
              { label: '공유 성공', value: mobileHandoff.shareSucceeded, tone: mobileHandoff.shareSucceeded > 0 ? 'good' : 'neutral' },
              { label: '공유 실패', value: mobileHandoff.shareFailed, tone: mobileHandoff.shareFailed > 0 ? 'bad' : 'neutral' },
              { label: '공유 전환율', value: `${mobileHandoff.shareConversionRate}%`, tone: mobileHandoff.shareConversionRate > 30 ? 'good' : 'neutral' },
              { label: '모바일 -> PC', value: mobileHandoff.pcOpened, tone: mobileHandoff.pcOpened > 0 ? 'good' : 'neutral' },
              { label: '공유 후 PC 미접근', value: mobileHandoff.sharedButNotOpened, tone: mobileHandoff.sharedButNotOpened > 0 ? 'warn' : 'neutral' },
              { label: 'PC 접근 후 미사용', value: mobileHandoff.pcOpenedWithoutUse, tone: mobileHandoff.pcOpenedWithoutUse > 0 ? 'warn' : 'neutral' },
              { label: 'PC 접근 후 사용률', value: `${mobileHandoff.pcUsageRate}%`, tone: mobileHandoff.pcUsageRate > 30 ? 'good' : 'neutral' },
            ]}
          />
        </SectionPanel>

        <div className="rounded-lg border border-sky-400/20 bg-sky-400/10 px-4 py-3 text-sm text-sky-100">
          PC URL 접근은 공유 URL의 handoffId로 집계합니다. 최근 이벤트의 핸드오프 ID에서 같은 ID의 PC 접근이 최초인지 중복인지 확인할 수 있습니다.
        </div>

        <SectionPanel title="최근 모바일 이벤트">
          {mobileHandoff.recentEvents.length === 0 ? (
            <p className="p-5 text-sm text-white/50">최근 모바일 이벤트가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                  <tr>
                    <th className="px-5 py-3 font-medium">이벤트</th>
                    <th className="px-5 py-3 font-medium">핸드오프 ID</th>
                    <th className="px-5 py-3 font-medium">기기</th>
                    <th className="px-5 py-3 font-medium">상태</th>
                    <th className="px-5 py-3 font-medium">날짜 및 시간</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {mobileHandoff.recentEvents.map((event) => (
                    <tr key={event.id} className="transition hover:bg-white/5">
                      <td className="px-5 py-3 font-medium text-white">{mobileEventLabels[event.eventName] ?? event.eventName}</td>
                      <td className="px-5 py-3 font-mono text-xs text-white/55">{formatHandoffId(event)}</td>
                      <td className="px-5 py-3 text-white/65">{getDeviceLabel(event)}</td>
                      <td className="px-5 py-3 text-white/65">{event.statusLabel}</td>
                      <td className="px-5 py-3 text-white/45">{event.createdAtLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionPanel>
      </div>
    </DashboardPageFrame>
  )
}
