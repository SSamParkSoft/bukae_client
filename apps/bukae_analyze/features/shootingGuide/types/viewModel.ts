export interface ShootingSceneContentItemViewModel {
  label: string
  lines: string[]
  withBullet?: boolean
  withLeading?: boolean
  muted?: boolean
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
}

export interface ShootingGuideViewModel {
  scenes: ShootingSceneViewModel[]
}
