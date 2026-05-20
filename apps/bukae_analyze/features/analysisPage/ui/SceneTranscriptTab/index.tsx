import type { SceneTranscriptItemViewModel, SceneTranscriptsViewModel } from '@/features/videoAnalysis/types/viewModel'
import { SectionLabel } from '../AnalysisPrimitives'

function SceneCard({ scene }: { scene: SceneTranscriptItemViewModel }) {
  return (
    <div className="flex flex-col gap-3 border-b border-white/10 px-6 py-5">
      <div className="flex items-center gap-3">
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

      {scene.displayScript && (
        <p className="font-16-rg leading-relaxed text-white/90">
          {scene.displayScript}
        </p>
      )}

      {!scene.displayScript && scene.spokenTranscript && (
        <p className="font-16-rg leading-relaxed text-white/90">
          {scene.spokenTranscript}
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

      {scene.visualSummary && (
        <p className="font-12-rg text-white/40 leading-relaxed">
          {scene.visualSummary}
        </p>
      )}

      {!scene.hasTranscript && (
        <p className="font-12-rg text-white/30 italic">자막 없음</p>
      )}
    </div>
  )
}

function UnavailableView({ reason }: { reason?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/40">
      <p className="font-16-md">자막 데이터를 사용할 수 없습니다</p>
      {reason && <p className="font-14-rg">{reason}</p>}
    </div>
  )
}

interface Props {
  data: SceneTranscriptsViewModel
}

export function SceneTranscriptTab({ data }: Props) {
  if (!data.available) {
    return <UnavailableView reason={data.unavailableReason} />
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-4 px-6 py-4 border-b border-white/10">
        <span className="font-14-rg text-white/50">{data.sceneCountLabel}</span>
        <span className="font-14-rg text-white/50">{data.totalDurationLabel}</span>
        {data.language && (
          <span className="ml-auto font-12-md text-white/40 uppercase">{data.language}</span>
        )}
      </div>

      <div className="flex flex-col">
        {data.scenes.map((scene) => (
          <SceneCard key={scene.sceneNumber} scene={scene} />
        ))}
      </div>
    </div>
  )
}

export function SceneTranscriptTabLoading() {
  return (
    <div className="flex flex-col gap-3 px-6 py-5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <div className="h-7 w-7 rounded bg-white/10 animate-pulse" />
            <div className="h-5 w-24 rounded-full bg-white/10 animate-pulse" />
          </div>
          <div className="h-4 w-full rounded bg-white/10 animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-white/10 animate-pulse" />
        </div>
      ))}
    </div>
  )
}

export function SceneTranscriptTabError() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-white/40">
      <p className="font-16-md">자막을 불러오지 못했습니다</p>
      <p className="font-14-rg">잠시 후 다시 시도해 주세요</p>
    </div>
  )
}
