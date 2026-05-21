import Link from 'next/link'
import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import {
  flowDropoffPeriodOptions,
  resolveOpsFlowDropoffPeriod,
  type OpsFlowDropoffPeriodOption,
} from '@/lib/ops/dashboardViewModel'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'
import { FlowDropoffTable } from '../_components/DashboardSectionTables'

export const dynamic = 'force-dynamic'

function PeriodFilter({ selectedPeriod }: { selectedPeriod: OpsFlowDropoffPeriodOption }) {
  return (
    <div className="flex flex-wrap gap-2">
      {flowDropoffPeriodOptions.map((period) => {
        const isSelected = selectedPeriod.id === period.id

        return (
          <Link
            key={period.id}
            href={`/dashboard/flow-dropoff?period=${period.id}`}
            className={`rounded-md border px-3 py-2 text-sm font-medium transition ${
              isSelected
                ? 'border-sky-300/50 bg-sky-300/15 text-sky-100'
                : 'border-white/10 bg-white/6 text-white/55 hover:border-white/20 hover:text-white'
            }`}
          >
            {period.label}
          </Link>
        )
      })}
    </div>
  )
}

export default async function FlowDropoffPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>
}) {
  await requireOpsSession()

  const params = await searchParams
  const selectedPeriod = resolveOpsFlowDropoffPeriod(params.period)
  const dashboard = await getOpsDashboardViewModel({
    flowDropoffPeriod: selectedPeriod,
    includeAllEvents: true,
  })
  const { flowDropoff } = dashboard

  return (
    <DashboardPageFrame
      title="Flow Drop-off"
      description="선택 기간에 생성된 프로젝트를 project_id 기준으로 중복 제거해 각 flow와 step의 도달 수, 이전 단계 대비 이탈 수, 이탈률을 봅니다."
    >
      <section className="mb-6 rounded-lg border border-white/10 bg-white/6 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white/55">기간 필터</p>
            <h2 className="mt-1 text-lg font-semibold tracking-normal text-white">{selectedPeriod.description}</h2>
            <p className="mt-2 text-sm text-white/45">{flowDropoff.basisLabel}</p>
          </div>
          <PeriodFilter selectedPeriod={selectedPeriod} />
        </div>
      </section>

      <section className="mb-4 grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-white/10 bg-white/6 p-5">
          <p className="text-sm font-medium text-white/55">총 생성 프로젝트</p>
          <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{flowDropoff.totalProjects}</p>
          <p className="mt-1 text-xs text-white/45">최초 ops 로그가 있는 unique project_id</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/6 p-5">
          <p className="text-sm font-medium text-white/55">최종 단계 도달</p>
          <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{flowDropoff.finalStepReached}</p>
          <p className="mt-1 text-xs text-white/45">전체 대비 {flowDropoff.finalStepReachRate}%</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/6 p-5">
          <p className="text-sm font-medium text-white/55">최대 이탈 구간</p>
          <p className="mt-3 text-2xl font-semibold tracking-normal text-white">
            {flowDropoff.largestDropoff ? `${flowDropoff.largestDropoff.count}` : '-'}
          </p>
          <p className="mt-1 text-xs text-white/45">
            {flowDropoff.largestDropoff
              ? `${flowDropoff.largestDropoff.label} · ${flowDropoff.largestDropoff.rate}%`
              : '비교 가능한 이전 단계가 없습니다'}
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {flowDropoff.funnels.map((funnel) => (
          <div key={funnel.flow} className="rounded-lg border border-white/10 bg-white/6 p-5">
            <p className="text-sm font-medium text-white/55">{funnel.label}</p>
            <p className="mt-3 text-2xl font-semibold tracking-normal text-white">{funnel.reached}</p>
            <p className="mt-1 text-xs text-white/45">도달 프로젝트 · 전체 대비 {funnel.reachRate}%</p>
            <div className="mt-4 grid grid-cols-4 gap-2 text-xs text-white/60">
              <span className="text-emerald-200">성공 {funnel.successRate}%</span>
              <span className="text-red-200">실패 {funnel.failureRate}%</span>
              <span className="text-violet-200">이탈 {funnel.abandonedRate}%</span>
              <span className="text-sky-200">미완료 {funnel.incompleteRate}%</span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2 text-xs text-white/45">
              <span>viewed {funnel.viewed}</span>
              <span>started {funnel.started}</span>
              <span>blocked {funnel.blocked}</span>
              <span>abandoned {funnel.abandoned}</span>
              <span>failed {funnel.failed}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="mt-8">
        <SectionPanel title="단계별 이탈률">
          <FlowDropoffTable rows={flowDropoff.steps} />
        </SectionPanel>
      </div>
    </DashboardPageFrame>
  )
}
