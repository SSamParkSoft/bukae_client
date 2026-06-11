import type { ReactNode } from 'react'
import type { SceneTranscriptItemViewModel } from '@/features/videoAnalysis/types/viewModel'

const SOURCE_BADGE_CLASSNAME = 'shrink-0 rounded-full border border-highlight/30 bg-highlight/15 px-2 py-0.5 font-12-md text-highlight'
const SOURCE_PANEL_CLASSNAME = 'rounded-md border border-white/10 bg-white/[0.06] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
const INFERENCE_BADGE_CLASSNAME = 'shrink-0 rounded-full border border-yellow-300/35 bg-yellow-300/15 px-2 py-0.5 font-12-md text-yellow-200'
const INACCURATE_BADGE_CLASSNAME = 'shrink-0 rounded-full border border-red-300/35 bg-red-400/15 px-2 py-0.5 font-12-md text-red-200'
const OVERLAY_BADGE_CLASSNAME = 'max-w-full truncate rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-12-rg text-white/70'
const DEFAULT_INFERENCE_REASON = '음성 흐름과 화면 자막 근거를 함께 사용해 나레이션을 추론했어요.'
const DEFAULT_INACCURATE_REASON = 'AI가 부정확한 답변으로 응답했어요.'

function normalizeForCompare(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

function cleanOverlayFromText(value: string, overlays: string[]): string {
  let text = value.trim()
  for (const overlay of overlays) {
    const target = overlay.trim()
    if (!target) continue
    const normalizedText = normalizeForCompare(text)
    const normalizedOverlay = normalizeForCompare(target)
    if (!normalizedOverlay) continue
    if (normalizedText === normalizedOverlay) return ''
    if (!normalizedText.includes(normalizedOverlay)) continue
    text = text.replaceAll(target, ' ')
  }
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/^[,./!?·:;~\s]+/g, '')
    .replace(/[,/·:;~\s]+$/g, '')
    .trim()
}

function subtitleBodyText(scene: SceneTranscriptItemViewModel): string | undefined {
  const overlays = (scene.overlayText ?? []).map((item) => item.trim()).filter(Boolean)
  const sourceItems = scene.onScreenText?.length ? scene.onScreenText : scene.displayScript ? [scene.displayScript] : []
  const cleaned = sourceItems
    .map((item) => cleanOverlayFromText(item, overlays))
    .filter(Boolean)

  return cleaned.length > 0 ? cleaned.join(', ') : undefined
}

function ScriptSourcePanel({
  label,
  value,
  emptyMessage,
  badgeClassName = SOURCE_BADGE_CLASSNAME,
  overlayText,
  trailing,
}: {
  label: string
  value?: string
  emptyMessage: string
  badgeClassName?: string
  overlayText?: string[]
  trailing?: ReactNode
}) {
  const text = value?.trim()
  const overlays = (overlayText ?? []).map((item) => item.trim()).filter(Boolean)

  return (
    <div className={SOURCE_PANEL_CLASSNAME}>
      <div className="mb-2 flex items-center gap-2">
        <span className={badgeClassName}>{label}</span>
        <span className="h-px flex-1 bg-white/10" />
        {trailing}
      </div>
      {overlays.length > 0 && (
        <div className="mb-2 flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="shrink-0 font-12-md text-white/45">고정자막:</span>
          {overlays.map((overlay) => (
            <span key={overlay} className={OVERLAY_BADGE_CLASSNAME} title={overlay}>
              {overlay}
            </span>
          ))}
        </div>
      )}
      <p className={`font-16-rg leading-relaxed ${text ? 'text-white/84' : 'text-white/45'}`}>
        {text || emptyMessage}
      </p>
    </div>
  )
}

export function SceneTranscriptCard({ scene }: { scene: SceneTranscriptItemViewModel }) {
  const subtitleScript = subtitleBodyText(scene)
  const narrationScript = scene.spokenTranscript?.trim()
  const inferenceReason = scene.spokenTranscriptInferenceReason?.trim() || DEFAULT_INFERENCE_REASON
  const inaccurateReason = scene.spokenTranscriptInaccurateReason?.trim() || DEFAULT_INACCURATE_REASON
  const narrationBadge = scene.spokenTranscriptInaccurate ? (
    <span className={INACCURATE_BADGE_CLASSNAME} title={inaccurateReason}>
      부정확
    </span>
  ) : scene.spokenTranscriptInference ? (
    <span className={INFERENCE_BADGE_CLASSNAME} title={inferenceReason}>
      AI추론
    </span>
  ) : undefined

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
          overlayText={scene.overlayText}
          emptyMessage="자막 소스가 탐색되지 않았어요"
        />
        <ScriptSourcePanel
          label="나레이션"
          value={narrationScript}
          emptyMessage="나레이션 소스가 탐색되지 않았어요"
          trailing={narrationBadge}
        />
      </div>

      {scene.visualSummary && scene.visualSummary !== subtitleScript && scene.visualSummary !== narrationScript && (
        <p className="font-12-rg text-white/40 leading-relaxed">
          {scene.visualSummary}
        </p>
      )}

    </div>
  )
}
