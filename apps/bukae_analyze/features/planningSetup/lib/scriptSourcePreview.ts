import type {
  FixedOverlay,
  ReferenceTemplateScriptSourceChoice,
  ScriptTrackSegment,
  ScriptTracks,
} from '@/lib/types/domain'

export interface ScriptSourcePreview {
  segments: ScriptTrackSegment[]
  fixedOverlays: FixedOverlay[]
}

export function getScriptSourceChoiceLabel(
  choice: ReferenceTemplateScriptSourceChoice
): string {
  return choice === 'subtitle' ? '자막' : '나레이션'
}

export function getScriptSourcePreview(
  scriptTracks: ScriptTracks,
  choice: ReferenceTemplateScriptSourceChoice
): ScriptSourcePreview {
  const segments = choice === 'subtitle'
    ? scriptTracks.screenTextEvents
    : scriptTracks.narrationSegments

  return {
    segments: [...segments].sort((left, right) => (
      left.startTimeSec - right.startTimeSec || left.id.localeCompare(right.id)
    )),
    fixedOverlays: scriptTracks.fixedOverlays,
  }
}
