import { PageTitle } from '@/components/page/PageTitle'
import { PlanningSessionLoading } from '@/features/aiPlanning/ui/PlanningSessionLoading'

export default function AiPlanningLoading() {
  return (
    <div className="pt-10">
      <PageTitle
        title="AI 기획"
        description="레퍼런스 영상의 자막과 장면 구조를 바탕으로, 바꿀 항목만 입력해 새 촬영가이드와 자막을 만들어드려요."
      />
      <div className="mx-6 mt-6 mb-10 h-px bg-white/40" />
      <PlanningSessionLoading />
    </div>
  )
}
