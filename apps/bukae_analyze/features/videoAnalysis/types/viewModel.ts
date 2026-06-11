import type {
  HookAnalysis,
  LabeledPoint,
  StorySegment,
  ThumbnailAnalysis,
  TrendInsight,
  VideoStructureAnalysis,
} from '@/lib/types/domain'

export interface ThumbnailAnalysisViewModel extends Omit<ThumbnailAnalysis, 'why'> {
  textRatioPercent?: string
  why?: string[]
}

export interface HookAnalysisViewModel extends Omit<HookAnalysis, 'why'> {
  why: string[]
  durationLabel: string
  hookDurationSecLabel: string
  videoLengthLabel?: string
  sceneCountLabel: string
  avgCutLengthLabel?: string
  pacingLabel: string
}

export interface StorySegmentViewModel extends Omit<StorySegment, 'description'> {
  description: string[]
}

export interface LabeledItemViewModel extends Omit<LabeledPoint, 'description'> {
  description: string[]
}

export type TrendInsightViewModel = TrendInsight

export interface VideoStructureViewModel
  extends Omit<
    VideoStructureAnalysis,
    | 'viralPointCards'
    | 'directorComment'
    | 'trendContextDescription'
    | 'storyStructure'
    | 'editingPoints'
    | 'ctaStrategy'
  > {
  viralPoints: string[]
  directorComment?: string[]
  trendContextDescription?: string[]
  storyStructure: StorySegmentViewModel[]
  editingPoints?: LabeledItemViewModel[]
  ctaStrategy?: LabeledItemViewModel[]
}

export interface VideoAnalysisViewModel {
  thumbnail: ThumbnailAnalysisViewModel
  hook: HookAnalysisViewModel
  structure: VideoStructureViewModel
}

export interface SceneTranscriptItemViewModel {
  sceneNumber: number
  sceneRole?: string
  timeRangeLabel: string
  durationLabel?: string
  onScreenText?: string[]
  displayScript?: string
  spokenTranscript?: string
  spokenTranscriptInference?: boolean
  spokenTranscriptInferenceReason?: string
  spokenTranscriptInaccurate?: boolean
  spokenTranscriptInaccurateReason?: string
  speechRecognitionTranscript?: string
  overlayText?: string[]
  visualSummary?: string
  confidence?: string
  notes?: string
}

export interface SceneTranscriptsViewModel {
  available: boolean
  unavailableReason?: string
  sceneCountLabel: string
  totalDurationLabel: string
  language?: string
  scenes: SceneTranscriptItemViewModel[]
}
