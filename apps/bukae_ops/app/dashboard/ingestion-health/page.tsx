import { requireOpsSession } from '@/lib/auth/session'
import { getOpsDashboardViewModel } from '@/lib/ops/dashboardData'
import { getVercelDrainIngestionSummary } from '@/lib/ops/vercelDrains'
import { DashboardPageFrame, SectionPanel } from '../_components/DashboardLayout'

export const dynamic = 'force-dynamic'

export default async function IngestionHealthPage() {
  await requireOpsSession()

  const [dashboard, vercelDrains] = await Promise.all([
    getOpsDashboardViewModel(),
    getVercelDrainIngestionSummary(),
  ])
  const rows = [
    ['Vercel Analytics 수신', vercelDrains.analyticsEventsToday],
    ['Speed Insights 수신', vercelDrains.speedMetricsToday],
    ['Sentry webhook 수신', dashboard.ingestionHealth.sentryWebhookCount],
    ['Supabase insert 성공', dashboard.ingestionHealth.supabaseInsertSucceeded],
    ['Supabase insert 실패', dashboard.ingestionHealth.supabaseInsertFailed],
    ['skipped webhook', dashboard.ingestionHealth.skippedWebhookCount],
    ['unknown error category', `${dashboard.ingestionHealth.unknownErrorRatio}%`],
    ['projectId 누락', `${dashboard.ingestionHealth.missingProjectIdRatio}%`],
    ['userEmail 누락', `${dashboard.ingestionHealth.missingUserEmailRatio}%`],
    ['flow 누락', `${dashboard.ingestionHealth.missingFlowRatio}%`],
    ['step 누락', `${dashboard.ingestionHealth.missingStepRatio}%`],
    ['최근 7일 raw event', dashboard.ingestionHealth.rawEventCountLast7Days],
    ['summary 갱신', dashboard.ingestionHealth.summaryUpdatedAtLabel],
    ['cron cleanup', '-'],
  ]

  return (
    <DashboardPageFrame
      title="Data Quality / Ingestion Health"
      description="대시보드 데이터가 실제 운영 판단에 사용할 수 있는 상태인지 확인합니다."
    >
      <SectionPanel title="수집 품질 지표">
        <div className="grid gap-px bg-white/10 md:grid-cols-3 xl:grid-cols-4">
          {rows.map(([label, value]) => (
            <div key={label} className="min-h-20 bg-[#10161d] p-5">
              <p className="text-sm text-white/50">{label}</p>
              <p className="mt-2 text-lg font-semibold tracking-normal text-white">{value}</p>
            </div>
          ))}
        </div>
      </SectionPanel>
    </DashboardPageFrame>
  )
}
