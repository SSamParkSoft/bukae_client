import type { SceneTranscriptsResponseDto } from '@/lib/types/api/sceneTranscripts'
import type { DisplayScriptSource, SceneTranscriptsResult } from '@/lib/types/domain'

type SceneTranscriptDto = NonNullable<SceneTranscriptsResponseDto['scenes']>[number]

function textValue(value?: string): string {
  return value?.trim() ?? ''
}

function normalizeDisplayScriptSource(value?: string | null): DisplayScriptSource | undefined {
  if (value === 'narration' || value === 'subtitle' || value === 'mixed' || value === 'none') {
    return value
  }
  return undefined
}

function deriveDisplayScriptSource(scene: SceneTranscriptDto): DisplayScriptSource {
  const displayScript = textValue(scene.displayScript)
  if (!displayScript) return 'none'

  const spokenTranscript = textValue(scene.spokenTranscript)
  if (spokenTranscript && spokenTranscript === displayScript) return 'narration'

  const hasMatchingScreenText = scene.onScreenText?.some((text) => textValue(text) === displayScript)
  if (hasMatchingScreenText) return 'subtitle'

  if (spokenTranscript) return 'narration'

  return 'none'
}

export function mapSceneTranscripts(dto: SceneTranscriptsResponseDto): SceneTranscriptsResult {
  return {
    available: dto.available ?? true,
    unavailableReason: dto.unavailableReason ?? undefined,
    sceneCount: dto.sceneCount ?? dto.scenes?.length ?? 0,
    totalDurationSec: dto.totalDurationSec ?? 0,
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
      onScreenText: scene.onScreenText,
      displayScript: scene.displayScript,
      displayScriptSource: normalizeDisplayScriptSource(scene.displayScriptSource) ?? deriveDisplayScriptSource(scene),
      scriptSource: scene.scriptSource,
      transcriptAvailability: scene.transcriptAvailability,
      confidence: scene.confidence,
      notes: scene.notes,
    })),
  }
}
