import { Activity, Gauge, MousePointerClick } from 'lucide-react'
import { requireOpsSession } from '@/lib/auth/session'
import { getVercelObservabilityViewModel } from '@/lib/ops/vercelDrains'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

function MetricCard({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: number | string
  tone?: 'neutral' | 'warn' | 'bad'
}) {
  const toneClass = {
    neutral: 'border-white/10 bg-white/6',
    warn: 'border-amber-400/30 bg-amber-400/10',
    bad: 'border-red-400/30 bg-red-400/10',
  }[tone]

  return (
    <div className={`rounded-lg border p-5 ${toneClass}`}>
      <p className="text-sm font-medium text-white/55">{label}</p>
      <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{value}</p>
    </div>
  )
}

function valueWithUnit(value: number, unit: string) {
  return unit ? `${value}${unit}` : String(value)
}

function getMetricDescription(metricType: string) {
  switch (metricType) {
    case 'CLS':
      return '화면 요소가 갑자기 밀린 정도'
    case 'FCP':
      return '첫 콘텐츠가 보이기까지 걸린 시간'
    case 'FID':
      return '첫 사용자 입력에 반응하기까지 걸린 시간'
    case 'INP':
      return '사용자 입력 반응 속도의 전반적 품질'
    case 'LCP':
      return '가장 큰 콘텐츠가 보이기까지 걸린 시간'
    case 'TTFB':
      return '서버 첫 응답을 받기까지 걸린 시간'
    default:
      return 'Vercel Speed Insights 성능 측정값'
  }
}

export default async function VercelObservabilityPage() {
  await requireOpsSession()

  const dashboard = await getVercelObservabilityViewModel()

  return (
    <DashboardPageFrame
      title="Vercel 사용/성능 지표"
      description="bukae-analyze의 페이지뷰, 커스텀 이벤트, 실제 사용자 성능 지표를 확인합니다."
    >
      <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        <MetricCard label="오늘 Analytics 수신" value={dashboard.overview.analyticsEventsToday} />
        <MetricCard label="오늘 Speed 수신" value={dashboard.overview.speedMetricsToday} />
        <MetricCard label="7일 pageviews" value={dashboard.overview.pageviewsLast7Days} />
        <MetricCard label="7일 사용자 행동 이벤트" value={dashboard.overview.customEventsLast7Days} />
        <MetricCard label="7일 세션/기기" value={dashboard.overview.uniqueSessionsLast7Days} />
        <MetricCard label="성능 측정 route" value={dashboard.overview.measuredRoutesLast7Days} />
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <SectionPanel title="방문 많은 경로">
          {dashboard.topPaths.length === 0 ? (
            <p className="px-5 py-8 text-sm text-white/50">수신된 path 데이터가 없습니다.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {dashboard.topPaths.map((item) => (
                <div key={item.key} className="grid grid-cols-[1fr_auto] gap-4 px-5 py-3 text-sm">
                  <span className="font-mono text-xs text-white">{item.label}</span>
                  <span className="text-white/65">{item.count}</span>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>

        <SectionPanel title="많이 발생한 사용자 행동">
          {dashboard.topEvents.length === 0 ? (
            <p className="px-5 py-8 text-sm text-white/50">수신된 사용자 행동 이벤트가 없습니다.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {dashboard.topEvents.map((item) => (
                <div key={item.key} className="grid grid-cols-[1fr_auto] gap-4 px-5 py-3 text-sm">
                  <span className="font-mono text-xs text-white">{item.label}</span>
                  <span className="text-white/65">{item.count}</span>
                </div>
              ))}
            </div>
          )}
        </SectionPanel>
      </div>

      <div className="mt-8">
        <SectionPanel title="성능 지표 요약">
          {dashboard.speedMetrics.length === 0 ? (
            <p className="px-5 py-8 text-sm text-white/50">수신된 Speed Insights 지표가 없습니다.</p>
          ) : (
            <div className="grid gap-px bg-white/10 md:grid-cols-2 xl:grid-cols-5">
              {dashboard.speedMetrics.map((metric) => {
                const toneClass = {
                  neutral: 'text-emerald-200',
                  warn: 'text-amber-200',
                  bad: 'text-red-200',
                }[metric.tone]

                return (
                  <div key={metric.metricType} className="min-h-36 bg-[#10161d] p-5">
                    <div className="flex items-center gap-2 text-white/55">
                      <Gauge className="size-4" />
                      <p className="text-sm font-medium">{metric.metricType}</p>
                    </div>
                    <p className="mt-2 min-h-8 text-xs leading-4 text-white/45">
                      {getMetricDescription(metric.metricType)}
                    </p>
                    <p className={`mt-3 text-2xl font-semibold tracking-normal ${toneClass}`}>
                      {valueWithUnit(metric.p75, metric.unit)}
                    </p>
                    <p className="mt-2 text-xs text-white/50">
                      p75 · 평균 {valueWithUnit(metric.average, metric.unit)} · 최악 {valueWithUnit(metric.worst, metric.unit)}
                    </p>
                    <p className="mt-1 text-xs text-white/40">{metric.count}개 샘플</p>
                  </div>
                )
              })}
            </div>
          )}
        </SectionPanel>
      </div>

      <div className="mt-8">
        <SectionPanel title="최근 사용자 행동 이벤트">
          {dashboard.recentEvents.length === 0 ? (
            <p className="px-5 py-8 text-sm text-white/50">최근 Analytics 이벤트가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
                <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                  <tr>
                    <th className="px-5 py-3 font-medium">수신 시간</th>
                    <th className="px-5 py-3 font-medium">이벤트</th>
                    <th className="px-5 py-3 font-medium">path</th>
                    <th className="px-5 py-3 font-medium">project</th>
                    <th className="px-5 py-3 font-medium">기능 / 확인 지점</th>
                    <th className="px-5 py-3 font-medium">status</th>
                    <th className="px-5 py-3 font-medium">action</th>
                    <th className="px-5 py-3 font-medium">맥락</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {dashboard.recentEvents.map((event) => (
                    <tr key={event.id} className="transition hover:bg-white/5">
                      <td className="whitespace-nowrap px-5 py-3 text-white/50">{event.receivedAtLabel}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {event.eventType === 'event' ? (
                            <MousePointerClick className="size-4 text-sky-300" />
                          ) : (
                            <Activity className="size-4 text-emerald-300" />
                          )}
                          <div>
                            <p className="font-mono text-xs text-white">{event.eventName}</p>
                            <p className="mt-1 text-xs text-white/40">{event.eventType}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-white/75">{event.path}</td>
                      <td className="px-5 py-3 font-mono text-xs text-white/65">{event.projectId ?? '-'}</td>
                      <td className="px-5 py-3">
                        <p className="text-white/75">{event.feature ?? '-'}</p>
                        <p className="mt-1 text-xs text-white/40">{event.checkPoint ?? '-'}</p>
                      </td>
                      <td className="px-5 py-3 text-white/65">{event.status ?? '-'}</td>
                      <td className="max-w-[260px] truncate px-5 py-3 font-mono text-xs text-white/55">
                        {event.actionId ?? '-'}
                      </td>
                      <td className="px-5 py-3 text-xs text-white/50">
                        {[event.userEmail, event.country, event.device, event.browser].filter(Boolean).join(' · ') || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionPanel>
      </div>

      <div className="mt-8">
        <SectionPanel title="성능 확인이 필요한 경로">
          {dashboard.slowRoutes.length === 0 ? (
            <p className="px-5 py-8 text-sm text-white/50">성능 지표가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead className="border-b border-white/10 bg-white/6 text-xs uppercase text-white/45">
                  <tr>
                    <th className="px-5 py-3 font-medium">수신 시간</th>
                    <th className="px-5 py-3 font-medium">지표</th>
                    <th className="px-5 py-3 font-medium">값</th>
                    <th className="px-5 py-3 font-medium">path</th>
                    <th className="px-5 py-3 font-medium">route</th>
                    <th className="px-5 py-3 font-medium">맥락</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {dashboard.slowRoutes.map((route) => {
                    const toneClass = {
                      neutral: 'text-emerald-200',
                      warn: 'text-amber-200',
                      bad: 'text-red-200',
                    }[route.tone]

                    return (
                      <tr key={route.key} className="transition hover:bg-white/5">
                        <td className="whitespace-nowrap px-5 py-3 text-white/50">{route.receivedAtLabel}</td>
                        <td className="px-5 py-3 text-white">{route.metricType}</td>
                        <td className={`px-5 py-3 font-semibold ${toneClass}`}>
                          {valueWithUnit(route.value, route.unit)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-white/75">{route.path}</td>
                        <td className="px-5 py-3 font-mono text-xs text-white/50">{route.route ?? '-'}</td>
                        <td className="px-5 py-3 text-xs text-white/50">
                          {[route.device, route.browser].filter(Boolean).join(' · ') || '-'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionPanel>
      </div>

      <p className="mt-6 text-xs text-white/35">최근 갱신: {dashboard.loadedAtLabel}</p>
    </DashboardPageFrame>
  )
}
