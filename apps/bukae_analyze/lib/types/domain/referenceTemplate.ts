export type CreationMode = 'reference_template' | 'reference_mood'
export type ReferenceTemplateScriptSourceChoice = 'subtitle' | 'narration'

export type ReferenceTemplatePreparationStatus =
  | 'idle'
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'unknown'

export interface ReferenceTemplateSlot {
  slotId: string
  label: string
  guide: string
  originalText: string
  reason?: string
  source: 'ai' | 'custom'
}

export interface ReferenceTemplateFrameworkBlock {
  blockId: string
  title: string
  body: string
  slotIds?: string[]
  transition?: ReferenceTemplateSceneTransition
}

export interface ReferenceTemplateSceneTransition {
  type:
    | 'cut'
    | 'jump_cut'
    | 'match_cut'
    | 'fade'
    | 'dissolve'
    | 'slide'
    | 'wipe'
    | 'zoom'
    | 'whip_pan'
    | 'flash'
    | 'glitch'
    | 'mask'
    | 'hold'
    | 'unknown'
  label: string
  evidence: string
  confidence: number
}

export interface ReferenceTemplateFinalScriptScene {
  sceneId: string
  title: string
  script: string
  transition?: ReferenceTemplateSceneTransition
}

export interface ReferenceTemplateReplacementDirective {
  slotId: string
  label: string
  originalText: string
  replacementText: string
  source: 'ai' | 'custom'
  applyTo: ('script' | 'visualGuide' | 'directorComment')[]
}

export interface ReferenceTemplateSceneNote {
  sceneRole: string
  referenceDevice: string
  adaptationGuidance: string
  sourceSpecificElements: string[]
}

export interface ReferenceTemplateVisualReference {
  visualRole: string
  subjectFocus: string
  shotComposition: string
  cameraDistance: string
  cameraMovement: string
  keyAction: string
  pacingNote: string
  avoidCopyingSpecifics: string[]
}

export interface ReferenceTemplateSceneAdaptationDraft {
  sceneNumber: number
  role: string
  timeRange: string
  sceneCore: string
  referenceScript: string
  editableScript: string
  overlayText: string[]
  editableOverlayText: string[]
  note: ReferenceTemplateSceneNote
  visualReference: ReferenceTemplateVisualReference
}

export interface ReferenceTemplateAdaptedScene {
  sceneNumber: number
  role: string
  timeRange: string
  sceneCore: string
  referenceScript: string
  finalScript: string
  overlayText: string[]
  note: ReferenceTemplateSceneNote
  visualReference: ReferenceTemplateVisualReference
}

export interface ReferenceTemplateFixedOverlayNote {
  cardRole: string
  editingGuidance: string
  sourceSpecificElements: string[]
}

export interface ReferenceTemplatePreparationResult {
  displayFramework: ReferenceTemplateFrameworkBlock[]
  slots: ReferenceTemplateSlot[]
  sceneAdaptationDrafts?: ReferenceTemplateSceneAdaptationDraft[]
  fixedOverlayNote?: ReferenceTemplateFixedOverlayNote | null
  sourceMappings: Record<string, unknown>[]
  generationContext: Record<string, unknown> | null
}

export interface ReferenceTemplatePreparation {
  preparationId: string
  status: ReferenceTemplatePreparationStatus
  projectId: string | null
  benchmarkAnalysisId: string | null
  createdAt: Date | null
  updatedAt: Date | null
  result: ReferenceTemplatePreparationResult | null
}

export interface ReferenceTemplateGenerationPayload {
  preparationId: string | null
  displayFramework: ReferenceTemplateFrameworkBlock[]
  finalScriptScenes: ReferenceTemplateFinalScriptScene[]
  replacementDirectives: ReferenceTemplateReplacementDirective[]
  adaptedScenes?: ReferenceTemplateAdaptedScene[]
  aiSlots: ReferenceTemplateSlot[]
  customSlots: ReferenceTemplateSlot[]
  slotValues: Record<string, string>
  generationContext: Record<string, unknown> | null
}
