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
            ]}
          />
        </SectionPanel>

        <SectionPanel title="최근 모바일 이벤트">
          {mobileHandoff.recentEvents.length === 0 ? (
            <p className="p-5 text-sm text-white/50">최근 모바일 이벤트가 없습니다.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {mobileHandoff.recentEvents.map((event) => (
                <div key={event.id} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-3 text-sm">
                  <div>
                    <span className="font-medium text-white">{event.eventName}</span>
                    {event.userEmail && (
                      <span className="ml-2 text-white/50">{event.userEmail}</span>
                    )}
                  </div>
                  <span className="text-white/50">{event.page}</span>
                  <span className="text-white/50">{event.statusLabel}</span>
                  <span className="text-white/40">{event.createdAtLabel}</span>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>
      </div>
    </DashboardPageFrame>
  )
}
