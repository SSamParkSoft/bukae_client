import type { SceneTranscriptItemViewModel } from '@/features/videoAnalysis/types/viewModel'

const SOURCE_BADGE_CLASSNAME = 'shrink-0 rounded-full border border-highlight/30 bg-highlight/15 px-2 py-0.5 font-12-md text-highlight'
const SOURCE_PANEL_CLASSNAME = 'rounded-md border border-white/10 bg-white/[0.06] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
const SUPPORTING_BADGE_CLASSNAME = 'shrink-0 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-12-md text-white/60'

function ScriptSourcePanel({
  label,
  value,
  emptyMessage,
  badgeClassName = SOURCE_BADGE_CLASSNAME,
}: {
  label: string
  value?: string
  emptyMessage: string
  badgeClassName?: string
}) {
  const text = value?.trim()

  return (
    <div className={SOURCE_PANEL_CLASSNAME}>
      <div className="mb-2 flex items-center gap-2">
        <span className={badgeClassName}>{label}</span>
        <span className="h-px flex-1 bg-white/10" />
      </div>
      <p className={`font-16-rg leading-relaxed ${text ? 'text-white/84' : 'text-white/45'}`}>
        {text || emptyMessage}
      </p>
    </div>
  )
}

export function SceneTranscriptCard({ scene }: { scene: SceneTranscriptItemViewModel }) {
  const subtitleScript = scene.displayScript?.trim()
  const narrationScript = scene.spokenTranscript?.trim()
  const speechRecognitionTranscript = scene.speechRecognitionTranscript?.trim()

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

      <div className="grid gap-3 md:grid-cols-2">
        <ScriptSourcePanel
          label="자막"
          value={subtitleScript}
          emptyMessage="자막 소스가 탐색되지 않았어요"
        />
        <ScriptSourcePanel
          label="나레이션"
          value={narrationScript}
          emptyMessage="나레이션 소스가 탐색되지 않았어요"
        />
      </div>

      {speechRecognitionTranscript && (
        <ScriptSourcePanel
          label="음성 인식 확인용"
          value={speechRecognitionTranscript}
          emptyMessage=""
          badgeClassName={SUPPORTING_BADGE_CLASSNAME}
        />
      )}

      {scene.visualSummary && scene.visualSummary !== subtitleScript && scene.visualSummary !== narrationScript && (
        <p className="font-12-rg text-white/40 leading-relaxed">
          {scene.visualSummary}
        </p>
      )}

    </div>
  )
}
