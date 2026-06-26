export interface ShootingSceneContentItemViewModel {
  label: string
  lines: string[]
  withBullet?: boolean
  withLeading?: boolean
  muted?: boolean
}

export interface ShootingSceneReferenceCaptureViewModel {
  imageUrl: string
  timestampSec: number | null
  label: string
}

export interface ShootingSceneViewModel {
  sceneKey: string
  sceneLabel: string
  durationLabel: string
  description: string
  visualGuideItems: ShootingSceneContentItemViewModel[]
  audioScriptItems: ShootingSceneContentItemViewModel[]
  fixedOverlayItems: ShootingSceneContentItemViewModel[]
  subtitleScriptItems: ShootingSceneContentItemViewModel[]
  planningBasisItems: ShootingSceneContentItemViewModel[]
  referenceCaptures?: ShootingSceneReferenceCaptureViewModel[]
}

export interface ShootingGuideViewModel {
  scenes: ShootingSceneViewModel[]
}
