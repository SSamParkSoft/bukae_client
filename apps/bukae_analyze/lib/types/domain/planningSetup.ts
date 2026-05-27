export type VideoCategory =
  | 'product-promo'
  | 'information'
  | 'review'
  | 'vlog'
  | 'self-narrative'
  | 'challenge-meme'
  | 'interview-talk'
  | 'tutorial'

export type FaceExposure = 'face-cam' | 'part-shot' | 'voiceover' | 'no-face'

export type VideoLength = 'under-15s' | '15-30s' | '30-45s' | '45-60s'

export type ShootingAvailability = 'yes' | 'no'

export type ReferenceUsageMode = 'structure_transfer' | 'inspiration_only'

export interface PlanningSetupAnswers {
  category: VideoCategory | 'custom' | null
  categoryCustom: string
  faceExposure: FaceExposure | null
  faceExposureCustom: string
  videoLength: VideoLength | 'custom' | null
  videoLengthCustom: string
  shooting: ShootingAvailability | null
  shootingEnvironment: string
  coreMaterial: string
  referenceUsageMode: ReferenceUsageMode
  referenceFocusPoint: string
}
