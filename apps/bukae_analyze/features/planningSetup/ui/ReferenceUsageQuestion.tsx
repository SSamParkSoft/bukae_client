import { Blocks, Sparkles, WandSparkles } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReferenceUsageMode } from '@/lib/types/domain'
import type { ReferenceUsageQuestionViewModel } from '@/features/planningSetup/types/viewModel'
import { IconButton, SectionHeader } from './PlanningSetupPrimitives'

const OPTIONS: { value: ReferenceUsageMode; label: string; icon: LucideIcon }[] = [
  { value: 'structure_transfer', label: '거의 그대로 바꿔 만들기', icon: Blocks },
  { value: 'inspiration_only', label: '핵심 재미만 가져오기', icon: Sparkles },
]

interface Props {
  data: ReferenceUsageQuestionViewModel
}

export function ReferenceUsageQuestion({ data }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        icon={WandSparkles}
        title="레퍼런스 활용"
        subtitle="레퍼런스를 어떻게 활용할까요?"
      />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4">
          {OPTIONS.map(option => (
            <IconButton
              key={option.value}
              icon={option.icon}
              label={option.label}
              selected={data.selected === option.value}
              onClick={() => data.onSelect(option.value)}
            />
          ))}
        </div>
        <label className="flex flex-col gap-3">
          <span
            className="font-medium tracking-[-0.04em] leading-[1.4] text-white/80"
            style={{ fontSize: 'clamp(12px, 0.83vw, 16px)' }}
          >
            레퍼런스에서 가장 살리고 싶은 포인트는 무엇인가요?
          </span>
          <textarea
            value={data.focusPoint}
            onChange={e => data.onFocusPointChange(e.target.value)}
            placeholder="예: 레퍼런스 영상의 흐름과 구성을 참고하되, 영상 주제를 OO로 바꾸고 싶어요."
            rows={3}
            className="w-full px-6 py-4 rounded-lg border border-white/40 bg-transparent font-normal tracking-[-0.04em] leading-[1.4] text-white/80 resize-none focus:outline-none focus:border-white/60 placeholder:text-white/35"
            style={{ fontSize: 'clamp(12px, 0.83vw, 16px)' }}
          />
        </label>
      </div>
    </div>
  )
}
