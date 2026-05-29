export type CreationMode = 'reference_template' | 'reference_mood'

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
  source: 'ai' | 'custom'
}

export interface ReferenceTemplateFrameworkBlock {
  blockId: string
  title: string
  body: string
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

export interface ReferenceTemplatePreparationResult {
  displayFramework: ReferenceTemplateFrameworkBlock[]
  slots: ReferenceTemplateSlot[]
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
  aiSlots: ReferenceTemplateSlot[]
  customSlots: ReferenceTemplateSlot[]
  slotValues: Record<string, string>
  generationContext: Record<string, unknown> | null
}
