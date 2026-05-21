import { PageTitle } from '@/components/page/PageTitle'

function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg border border-white/10 bg-white/8 ${className}`}
      aria-hidden
    />
  )
}

function QuestionSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <SkeletonBlock className="h-6 w-[180px]" />
      <SkeletonBlock className={tall ? 'h-[180px]' : 'h-[132px]'} />
    </div>
  )
}

export default function PlanningSetupLoading() {
  return (
    <div className="pt-10">
      <PageTitle
        title="기획 프리세팅"
        description="영상을 기획하기 전에 사전 설정하면, AI가 더 정확한 기획안을 제안해드릴 수 있어요."
      />
      <div className="mx-6 mt-6 mb-10 h-px bg-white/40" />
      <div className="mx-6 mb-10">
        <SkeletonBlock className="h-[92px] w-full max-w-[720px]" />
      </div>
      <div className="flex pb-32">
        <div className="flex min-w-0 flex-1 flex-col gap-10 px-6">
          <QuestionSkeleton />
          <div className="h-px bg-white/20" />
          <QuestionSkeleton />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-10 px-6">
          <QuestionSkeleton />
          <div className="h-px bg-white/20" />
          <QuestionSkeleton />
          <div className="h-px bg-white/20" />
          <QuestionSkeleton tall />
        </div>
      </div>
    </div>
  )
}
