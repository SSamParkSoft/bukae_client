export type DisplayScriptSource = 'narration' | 'subtitle' | 'mixed' | 'none'

export interface SceneTranscriptItem {
  sceneNumber: number
  sceneRole?: string
  timeRange?: string
  startTimeSec?: number
  endTimeSec?: number
  durationSec?: number
  visualSummary?: string
  spokenTranscript?: string
  onScreenText?: string[]
  displayScript?: string
  displayScriptSource: DisplayScriptSource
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
  language?: string
  platformType?: string
  scenes: SceneTranscriptItem[]
}
