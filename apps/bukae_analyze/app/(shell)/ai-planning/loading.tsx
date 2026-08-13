import { PlanningSessionLoading } from '@/features/aiPlanning/ui/PlanningSessionLoading'

export default function AiPlanningLoading() {
  return (
    <div className="pt-10">
      <div className="mx-6 mt-6 mb-10 h-px bg-white/40" />
      <PlanningSessionLoading />
    </div>
  )
}
