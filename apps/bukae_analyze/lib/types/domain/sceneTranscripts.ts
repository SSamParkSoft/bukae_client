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

export interface SceneTranscriptsResult {
  available: boolean
  unavailableReason?: string
  sceneCount: number
  totalDurationSec: number
  transcriptMode?: 'subtitle_dominant' | 'mixed_narration_subtitle'
  language?: string
  platformType?: string
  scenes: SceneTranscriptItem[]
}
