import { z } from 'zod'

const ReferenceTemplateSlotSchema = z
  .object({
    slotId: z.string().optional(),
    slot_id: z.string().optional(),
    label: z.string().optional(),
    name: z.string().optional(),
    guide: z.string().optional(),
    placeholder: z.string().optional(),
    originalText: z.string().optional(),
    original_text: z.string().optional(),
    reason: z.string().optional(),
    evidence: z.string().optional(),
  })
  .passthrough()

export const ReferenceTemplatePreparationResponseSchema = z
  .object({
    preparationId: z.string().optional(),
    preparation_id: z.string().optional(),
    status: z.string().optional(),
    projectId: z.string().nullable().optional(),
    project_id: z.string().nullable().optional(),
    benchmarkAnalysisId: z.string().nullable().optional(),
    benchmark_analysis_id: z.string().nullable().optional(),
    displayFramework: z.unknown().optional(),
    display_framework: z.unknown().optional(),
    slots: z.array(ReferenceTemplateSlotSchema).optional(),
    sourceMappings: z.array(z.record(z.string(), z.unknown())).optional(),
    source_mappings: z.array(z.record(z.string(), z.unknown())).optional(),
    replacementDirectives: z.array(z.record(z.string(), z.unknown())).optional(),
    replacement_directives: z.array(z.record(z.string(), z.unknown())).optional(),
    sceneAdaptationDrafts: z.array(z.record(z.string(), z.unknown())).optional(),
    scene_adaptation_drafts: z.array(z.record(z.string(), z.unknown())).optional(),
    adaptedScenes: z.array(z.record(z.string(), z.unknown())).optional(),
    adapted_scenes: z.array(z.record(z.string(), z.unknown())).optional(),
    fixedOverlayNote: z.record(z.string(), z.unknown()).nullable().optional(),
    fixed_overlay_note: z.record(z.string(), z.unknown()).nullable().optional(),
    generationContext: z.record(z.string(), z.unknown()).nullable().optional(),
    generation_context: z.record(z.string(), z.unknown()).nullable().optional(),
    createdAt: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    updatedAt: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
  })
  .passthrough()

export type ReferenceTemplatePreparationResponseDto = z.infer<
  typeof ReferenceTemplatePreparationResponseSchema
>

export interface ReferenceTemplatePreparationRequestDto {
  benchmarkAnalysisId?: string | null
  scriptSourceChoice?: 'subtitle' | 'narration'
}
