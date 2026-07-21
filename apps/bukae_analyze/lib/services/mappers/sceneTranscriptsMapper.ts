import type { SceneTranscriptsResponseDto } from '@/lib/types/api/sceneTranscripts'
import type {
  FixedOverlay,
  SceneTranscriptsResult,
  ScriptTrackSegment,
  ScriptTracks,
} from '@/lib/types/domain'

export const SUPPORTED_SCRIPT_TRACKS_VERSION = 'benchmark_script_tracks.v1' as const

function mapFixedOverlay(overlay: NonNullable<SceneTranscriptsResponseDto['fixedOverlays']>[number]): FixedOverlay {
  return {
    id: overlay.id,
    type: overlay.type,
    text: overlay.text,
    firstSeenSec: overlay.firstSeenSec,
    appearanceStartSecs: overlay.appearanceStartSecs,
    sourceUnitIds: overlay.sourceUnitIds,
  }
}

function mapScriptTrackSegment(
  segment: NonNullable<SceneTranscriptsResponseDto['narrationSegments']>[number]
): ScriptTrackSegment {
  return {
    id: segment.id,
    startTimeSec: segment.startTimeSec,
    endTimeSec: segment.endTimeSec,
    text: segment.text,
    sourceUnitIds: segment.sourceUnitIds,
    confidence: segment.confidence,
  }
}

export function mapScriptTracks(
  dto: Pick<SceneTranscriptsResponseDto, 'scriptTracksVersion' | 'transcriptMode' | 'fixedOverlays' | 'narrationSegments' | 'screenTextEvents'>
): ScriptTracks | undefined {
  if (dto.scriptTracksVersion !== SUPPORTED_SCRIPT_TRACKS_VERSION) return undefined

  return {
    version: SUPPORTED_SCRIPT_TRACKS_VERSION,
    transcriptMode: dto.transcriptMode ?? undefined,
    fixedOverlays: (dto.fixedOverlays ?? []).map(mapFixedOverlay),
    narrationSegments: (dto.narrationSegments ?? []).map(mapScriptTrackSegment),
    screenTextEvents: (dto.screenTextEvents ?? []).map(mapScriptTrackSegment),
  }
}

export function mapSceneTranscripts(dto: SceneTranscriptsResponseDto): SceneTranscriptsResult {
  const scriptTracks = mapScriptTracks(dto)
  const available = Boolean(scriptTracks) && (dto.available ?? true)

  return {
    available,
    unavailableReason: available
      ? undefined
      : dto.unavailableReason ?? '독립 스크립트 트랙 데이터를 사용할 수 없습니다.',
    sceneCount: dto.sceneCount ?? dto.scenes?.length ?? 0,
    totalDurationSec: dto.totalDurationSec ?? 0,
    transcriptMode: dto.transcriptMode ?? undefined,
    language: dto.language,
    platformType: dto.platformType,
    scenes: (dto.scenes ?? []).map((scene) => ({
      sceneNumber: scene.sceneNumber,
      sceneRole: scene.sceneRole,
      timeRange: scene.timeRange,
      startTimeSec: scene.startTimeSec,
      endTimeSec: scene.endTimeSec,
      durationSec: scene.durationSec,
      visualSummary: scene.visualSummary,
      spokenTranscript: scene.spokenTranscript,
      spokenTranscriptInference: scene.spokenTranscriptInference,
      spokenTranscriptInferenceReason: scene.spokenTranscriptInferenceReason,
      spokenTranscriptInaccurate: scene.spokenTranscriptInaccurate,
      spokenTranscriptInaccurateReason: scene.spokenTranscriptInaccurateReason,
      speechRecognitionTranscript: scene.speechRecognitionTranscript,
      onScreenText: scene.onScreenText ?? scene.on_screen_text,
      overlayText: scene.overlayText ?? scene.overlay_text,
      displayScript: scene.displayScript ?? scene.display_script,
      scriptSource: scene.scriptSource ?? scene.script_source,
      transcriptAvailability: scene.transcriptAvailability ?? scene.transcript_availability,
      confidence: scene.confidence,
      notes: scene.notes,
    })),
    scriptTracks: available ? scriptTracks : undefined,
  }
}
