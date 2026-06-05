import type { SceneTranscriptItemViewModel } from '@/features/videoAnalysis/types/viewModel'
import { SectionLabel } from '../AnalysisPrimitives'

export function SceneTranscriptCard({ scene }: { scene: SceneTranscriptItemViewModel }) {
  const displayScript = scene.displayScript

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
        {scene.displayScriptSource === 'subtitle' && (
          <span className="shrink-0 rounded-full border border-highlight/30 bg-highlight/15 px-2 py-0.5 font-12-md text-highlight">
            자막 표시중
          </span>
        )}
        {scene.sceneRole && (
          <span className="ml-auto shrink-0 font-12-md text-white/50">
            {scene.sceneRole}
          </span>
        )}
      </div>

      {displayScript && (
        <p className="font-16-rg leading-relaxed text-white/90">
          {displayScript}
        </p>
      )}

      {scene.onScreenText && scene.onScreenText.length > 0 && (
        <div className="flex flex-col gap-1">
          <SectionLabel>화면 텍스트</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {scene.onScreenText.map((text, i) => (
              <span key={i} className="rounded bg-white/10 px-2 py-1 font-12-rg text-white/70">
                {text}
              </span>
            ))}
          </div>
        </div>
      )}

      {scene.visualSummary && scene.visualSummary !== displayScript && (
        <p className="font-12-rg text-white/40 leading-relaxed">
          {scene.visualSummary}
        </p>
      )}

      {!scene.hasTranscript && !displayScript && (
        <p className="font-12-rg text-white/30 italic">자막 없음</p>
      )}
    </div>
  )
}
