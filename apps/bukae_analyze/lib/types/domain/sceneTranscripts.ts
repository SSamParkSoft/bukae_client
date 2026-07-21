export interface SceneTranscriptItem {
  sceneNumber: number
  sceneRole?: string
  timeRange?: string
  startTimeSec?: number
  endTimeSec?: number
  durationSec?: number
  visualSummary?: string
  spokenTranscript?: string
  spokenTranscriptInference?: boolean
  spokenTranscriptInferenceReason?: string
  spokenTranscriptInaccurate?: boolean
  spokenTranscriptInaccurateReason?: string
  speechRecognitionTranscript?: string
  onScreenText?: string[]
  overlayText?: string[]
  displayScript?: string
  scriptSource?: string
  transcriptAvailability?: string
  confidence?: string
  notes?: string
}

export type ScriptTrackKind = 'narration' | 'screenText'

export interface FixedOverlay {
  id: string
  type: string
  text: string
  firstSeenSec: number
  appearanceStartSecs: number[]
  sourceUnitIds: string[]
}

export interface ScriptTrackSegment {
  id: string
  startTimeSec: number
  endTimeSec: number
  text: string
  sourceUnitIds: string[]
  confidence: string
}

export interface ScriptTracks {
  version: 'benchmark_script_tracks.v1'
  transcriptMode?: 'subtitle_dominant' | 'mixed_narration_subtitle'
  fixedOverlays: FixedOverlay[]
  narrationSegments: ScriptTrackSegment[]
  screenTextEvents: ScriptTrackSegment[]
}

export interface SceneTranscriptsResult {
  available: boolean
  unavailableReason?: string
  sceneCount: number
  totalDurationSec: number
  transcriptMode?: 'subtitle_dominant' | 'mixed_narration_subtitle'
  language?: string
  platformType?: string
  scenes: SceneTranscriptItem[]
  scriptTracks?: ScriptTracks
}
