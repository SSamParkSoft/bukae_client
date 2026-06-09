import type { SceneTranscriptItemViewModel } from '@/features/videoAnalysis/types/viewModel'
import { SectionLabel } from '../AnalysisPrimitives'

const SOURCE_BADGE_CLASSNAME = 'shrink-0 rounded-full border border-highlight/30 bg-highlight/15 px-2 py-0.5 font-12-md text-highlight'

function ScriptSourceLine({
  label,
  value,
  emptyMessage,
  className = 'font-14-rg',
}: {
  label: string
  value?: string
  emptyMessage: string
  className?: string
}) {
  const text = value?.trim()

  return (
    <p className={`flex items-start gap-2 leading-relaxed ${className}`}>
      <span className={SOURCE_BADGE_CLASSNAME}>{label}</span>
      <span className={text ? 'text-white/82' : 'text-white/45'}>
        {text || emptyMessage}
      </span>
    </p>
  )
}

export function SceneTranscriptCard({ scene }: { scene: SceneTranscriptItemViewModel }) {
  const subtitleScript = scene.displayScript?.trim()
  const narrationScript = scene.spokenTranscript?.trim()

  return (
    <div className="flex flex-col gap-3 border-b border-white/10 px-6 py-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex shrink-0 items-center justify-center rounded bg-white/15 font-16-md text-white"
          style={{ width: 28, height: 28 }}>
          {scene.sceneNumber}
        </span>
        {scene.timeRangeLabel && (
          <span className="rounded-full bg-white/10 px-3 py-1 font-12-rg text-white/60">
            {scene.timeRangeLabel}
          </span>
        )}
        {scene.durationLabel && (
          <span className="font-12-rg text-white/40">
            {scene.durationLabel}
          </span>
        )}
        {scene.sceneRole && (
          <span className="ml-auto shrink-0 font-12-md text-white/50">
            {scene.sceneRole}
          </span>
        )}
      </div>

      <div className="space-y-2">
        <ScriptSourceLine
          label="자막"
          value={subtitleScript}
          emptyMessage="자막 소스가 탐색되지 않았어요"
          className="font-16-rg"
        />
        <ScriptSourceLine
          label="나레이션"
          value={narrationScript}
          emptyMessage="나레이션 소스가 탐색되지 않았어요"
          className="font-16-rg"
        />
      </div>

      <div className="flex flex-col gap-1">
        <SectionLabel>화면 텍스트</SectionLabel>
        <div className="space-y-2">
          <ScriptSourceLine
            label="자막"
            value={subtitleScript}
            emptyMessage="자막 소스가 탐색되지 않았어요"
          />
          <ScriptSourceLine
            label="나레이션"
            value={narrationScript}
            emptyMessage="나레이션 소스가 탐색되지 않았어요"
          />
        </div>
      </div>

      {scene.visualSummary && scene.visualSummary !== subtitleScript && scene.visualSummary !== narrationScript && (
        <p className="font-12-rg text-white/40 leading-relaxed">
          {scene.visualSummary}
        </p>
      )}

    </div>
  )
}
