import { PageTitle } from '@/components/page/PageTitle'
import { PlanningSessionLoading } from '@/features/aiPlanning/ui/PlanningSessionLoading'

export default function AiPlanningLoading() {
  return (
    <div className="pt-10">
      <PageTitle
        title="AI 기획"
        description="레퍼런스 영상 분석을 바탕으로 질문에 답해 주세요. AI가 다음 영상의 기획 방향을 제안해 드릴게요."
      />
      <div className="mx-6 mt-6 mb-10 h-px bg-white/40" />
      <PlanningSessionLoading />
    </div>
  )
}
