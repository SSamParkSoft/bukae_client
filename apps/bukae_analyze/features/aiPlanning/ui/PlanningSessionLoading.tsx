import { PageLoadingState } from '@/components/loading/PageLoadingState'

export function PlanningSessionLoading() {
  return (
    <PageLoadingState
      size={160}
      label="PT1 질문을 준비하고 있습니다"
      stageLabel="분석 결과를 바탕으로 필요한 추가 질문을 생성하고 있어요."
    />
  )
}
