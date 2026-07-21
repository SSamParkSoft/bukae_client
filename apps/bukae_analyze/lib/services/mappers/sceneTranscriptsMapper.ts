import type { SceneTranscriptsResponseDto } from '@/lib/types/api/sceneTranscripts'
import type { SceneTranscriptsResult } from '@/lib/types/domain'

export function mapSceneTranscripts(dto: SceneTranscriptsResponseDto): SceneTranscriptsResult {
  return {
    available: dto.available ?? true,
    unavailableReason: dto.unavailableReason ?? undefined,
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
  }
}
