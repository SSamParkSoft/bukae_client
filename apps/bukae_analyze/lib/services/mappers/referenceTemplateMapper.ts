import type { ReferenceTemplatePreparationResponseDto } from '@/lib/types/api/referenceTemplate'
import type {
  ReferenceTemplateFixedOverlayNote,
  ReferenceTemplateFrameworkBlock,
  ReferenceTemplatePreparation,
  ReferenceTemplatePreparationStatus,
  ReferenceTemplateSceneAdaptationDraft,
  ReferenceTemplateSceneNote,
  ReferenceTemplateSceneTransition,
  ReferenceTemplateSlot,
  ReferenceTemplateVisualReference,
} from '@/lib/types/domain'

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function normalizeStatus(value: string | null | undefined): ReferenceTemplatePreparationStatus {
  switch (value) {
    case 'PENDING':
    case 'QUEUED':
    case 'pending':
    case 'queued':
      return 'pending'
    case 'RUNNING':
    case 'PROCESSING':
    case 'PREPARING':
    case 'running':
    case 'processing':
    case 'preparing':
      return 'running'
    case 'COMPLETED':
    case 'completed':
      return 'completed'
    case 'FAILED':
    case 'failed':
      return 'failed'
    default:
      return 'unknown'
  }
}

function readString(record: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }

  return fallback
}

function stripScriptPrefix(value: string): string {
  return value.replace(/^스크립트\s*:\s*/i, '').trim()
}

function mapFrameworkBlock(
  block: Record<string, unknown>,
  index: number
): ReferenceTemplateFrameworkBlock {
  const transition = mapSceneTransition(block.transition)
  const slotIds = readStringArray(block.slotIds ?? block.slot_ids)

  return {
    blockId: readString(block, ['blockId', 'block_id', 'id'], `framework-${index + 1}`),
    title: readString(block, ['title'], `프레임워크 ${index + 1}`),
    body: stripScriptPrefix(readString(block, ['body', 'text', 'content'])),
    ...(slotIds.length > 0 ? { slotIds } : {}),
    ...(transition ? { transition } : {}),
  }
}

function mapSceneTransition(value: unknown): ReferenceTemplateSceneTransition | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return undefined
  }

  const record = value as Record<string, unknown>
  const type = readString(record, ['type', 'transitionType', 'transition_type'], 'unknown')
  const allowedType: ReferenceTemplateSceneTransition['type'] =
    type === 'cut' || type === 'fade' || type === 'slide' || type === 'zoom' || type === 'hold'
      ? type
      : 'unknown'
  const confidence = typeof record.confidence === 'number'
    ? Math.max(0, Math.min(1, record.confidence))
    : 0

  return {
    type: allowedType,
    label: readString(record, ['label'], '전환 방식 판단 불가'),
    evidence: readString(record, ['evidence', 'reason']),
    confidence,
  }
}

function mapSlot(slot: Record<string, unknown>, index: number): ReferenceTemplateSlot {
  return {
    slotId: readString(slot, ['slotId', 'slot_id', 'id'], `ai-slot-${index + 1}`),
    label: readString(slot, ['label', 'name'], `바꿀 항목 ${index + 1}`),
    guide: readString(slot, ['guide', 'placeholder'], '변경할 내용을 입력해주세요.'),
    originalText: readString(slot, ['originalText', 'original_text']),
    reason: readString(slot, ['reason', 'evidence']) || undefined,
    source: 'ai',
  }
}

function readRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => (
      item !== null &&
      typeof item === 'object' &&
      !Array.isArray(item)
    ))
    : []
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim())
    : []
}

function mapFixedOverlayNote(value: unknown): ReferenceTemplateFixedOverlayNote | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }

  const record = value as Record<string, unknown>
  const note = {
    cardRole: readString(record, ['cardRole', 'card_role']),
    editingGuidance: readString(record, ['editingGuidance', 'editing_guidance']),
    sourceSpecificElements: readStringArray(record.sourceSpecificElements ?? record.source_specific_elements),
  }

  return note.cardRole || note.editingGuidance || note.sourceSpecificElements.length > 0 ? note : null
}

function readNumber(record: Record<string, unknown>, keys: string[], fallback: number): number {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value)
      if (Number.isFinite(parsed)) return parsed
    }
  }

  return fallback
}

function readNestedRecord(record: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  for (const key of keys) {
    const value = record[key]
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>
    }
  }

  return {}
}

function mapSceneNote(value: unknown): ReferenceTemplateSceneNote {
  const record = value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}

  return {
    sceneRole: readString(record, ['sceneRole', 'scene_role', 'role']),
    referenceDevice: readString(record, ['referenceDevice', 'reference_device', 'device']),
    adaptationGuidance: readString(record, ['adaptationGuidance', 'adaptation_guidance', 'guidance']),
    sourceSpecificElements: readStringArray(record.sourceSpecificElements ?? record.source_specific_elements),
  }
}

function mapVisualReference(value: unknown): ReferenceTemplateVisualReference {
  const record = value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}

  return {
    visualRole: readString(record, ['visualRole', 'visual_role', 'role']),
    subjectFocus: readString(record, ['subjectFocus', 'subject_focus']),
    shotComposition: readString(record, ['shotComposition', 'shot_composition', 'composition']),
    cameraDistance: readString(record, ['cameraDistance', 'camera_distance', 'shotSize', 'shot_size']),
    cameraMovement: readString(record, ['cameraMovement', 'camera_movement', 'movement']),
    keyAction: readString(record, ['keyAction', 'key_action', 'action']),
    pacingNote: readString(record, ['pacingNote', 'pacing_note', 'pacing']),
    avoidCopyingSpecifics: readStringArray(record.avoidCopyingSpecifics ?? record.avoid_copying_specifics),
  }
}

function mapSceneAdaptationDraft(
  scene: Record<string, unknown>,
  index: number
): ReferenceTemplateSceneAdaptationDraft {
  const referenceScript = stripScriptPrefix(readString(scene, [
    'referenceScript',
    'reference_script',
    'script',
    'displayScript',
    'display_script',
    'spokenTranscript',
    'spoken_transcript',
    'body',
    'text',
  ]))
  const editableScript = stripScriptPrefix(readString(scene, [
    'editableScript',
    'editable_script',
    'finalScript',
    'final_script',
  ], referenceScript))
  const overlayText = readStringArray(
    scene.overlayText
    ?? scene.overlay_text
    ?? scene.globalOverlayText
    ?? scene.global_overlay_text
  )
  const editableOverlayText = readStringArray(
    scene.editableOverlayText
    ?? scene.editable_overlay_text
    ?? scene.finalOverlayText
    ?? scene.final_overlay_text
  )

  return {
    sceneNumber: readNumber(scene, ['sceneNumber', 'scene_number'], index + 1),
    role: readString(scene, ['role', 'sceneRole', 'scene_role'], `Scene ${index + 1}`),
    timeRange: readString(scene, ['timeRange', 'time_range']),
    sceneCore: readString(scene, ['sceneCore', 'scene_core', 'scenePoint', 'scene_point', 'summary']),
    referenceScript,
    editableScript: editableScript || referenceScript,
    overlayText,
    editableOverlayText: editableOverlayText.length > 0 ? editableOverlayText : overlayText,
    note: mapSceneNote(readNestedRecord(scene, ['note', 'sceneNote', 'scene_note'])),
    visualReference: mapVisualReference(readNestedRecord(scene, ['visualReference', 'visual_reference'])),
  }
}

function mapSceneAdaptationDrafts(value: unknown): ReferenceTemplateSceneAdaptationDraft[] {
  return readRecordArray(value)
    .map(mapSceneAdaptationDraft)
    .filter((scene) => scene.referenceScript.trim() || scene.sceneCore.trim())
}

function mapDisplayFramework(value: unknown): ReferenceTemplateFrameworkBlock[] {
  if (Array.isArray(value)) {
    return readRecordArray(value).map(mapFrameworkBlock)
  }

  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    const scenes = readRecordArray(record.scenes)
    if (scenes.length > 0) {
      return scenes.map((scene, index) => {
        const transition = mapSceneTransition(scene.transition)
        const slotIds = readStringArray(scene.slotIds ?? scene.slot_ids)
        return {
          blockId: readString(scene, ['sceneId', 'scene_id', 'id'], `scene-${index + 1}`),
          title: readString(scene, ['role', 'title'], `Scene ${index + 1}`),
          body: buildSceneFrameworkBody(scene),
          ...(slotIds.length > 0 ? { slotIds } : {}),
          ...(transition ? { transition } : {}),
        }
      })
    }
  }

  return []
}

function buildSceneFrameworkBody(scene: Record<string, unknown>): string {
  const explicitBody = readString(scene, ['body', 'text', 'content'])
  if (explicitBody) return explicitBody

  const scriptSource = readString(scene, ['scriptSource', 'script_source']).toLowerCase()
  const displayScript = readString(scene, ['displayScript', 'display_script'])
  const scriptField = readString(scene, ['script'])
  const subtitle = readString(scene, ['subtitle'])
  const spokenTranscript = readString(scene, ['spokenTranscript', 'spoken_transcript'])
  const visualSummary = readString(scene, ['visualSummary', 'visual_summary'])
  const script = selectSceneScript({
    scriptSource,
    displayScript,
    scriptField,
    spokenTranscript,
    subtitle,
  })
  const lines = [
    script ? stripScriptPrefix(script) : '',
    visualSummary && !script ? `화면: ${visualSummary}` : '',
  ].filter(Boolean)

  return lines.join('\n')
}

function selectSceneScript({
  scriptSource,
  displayScript,
  scriptField,
  spokenTranscript,
  subtitle,
}: {
  scriptSource: string
  displayScript: string
  scriptField: string
  spokenTranscript: string
  subtitle: string
}): string {
  if (scriptSource === 'scene_context') return ''
  if (scriptSource === 'narration') {
    return spokenTranscript || displayScript || scriptField
  }
  if (scriptSource === 'subtitle') {
    return displayScript || scriptField || subtitle
  }

  return displayScript || scriptField || spokenTranscript || subtitle
}

function normalizePlaceholderToken(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const innerText = trimmed.replace(/^\[|\]$/g, '').trim()
  if (!innerText) return null

  return `[${innerText}]`
}

function filterSlotsForDisplayFramework(
  slots: ReferenceTemplateSlot[],
  displayFramework: ReferenceTemplateFrameworkBlock[],
  sourceMappings: Record<string, unknown>[]
): ReferenceTemplateSlot[] {
  const mappedSlotIds = new Set(
    sourceMappings
      .map((mapping) => readString(mapping, ['slotId', 'slot_id']))
      .filter(Boolean)
  )
  if (mappedSlotIds.size > 0) {
    return slots.filter((slot) => mappedSlotIds.has(slot.slotId))
  }

  const frameworkText = displayFramework.map((block) => block.body).join('\n')
  if (!frameworkText.trim()) return slots

  const matchedSlots = slots.filter((slot) => (
    normalizePlaceholderToken(slot.originalText)
      ? frameworkText.includes(normalizePlaceholderToken(slot.originalText) as string)
      : false
  ))

  return matchedSlots.length > 0 ? matchedSlots : slots
}

export function mapReferenceTemplatePreparation(
  dto: ReferenceTemplatePreparationResponseDto
): ReferenceTemplatePreparation {
  const displayFramework = mapDisplayFramework(dto.displayFramework ?? dto.display_framework)
  const sceneAdaptationDrafts = mapSceneAdaptationDrafts(
    dto.sceneAdaptationDrafts ?? dto.scene_adaptation_drafts
  )
  const fixedOverlayNote = mapFixedOverlayNote(dto.fixedOverlayNote ?? dto.fixed_overlay_note)
  const sourceMappings = dto.sourceMappings ?? dto.source_mappings ?? []
  const slots = filterSlotsForDisplayFramework(
    readRecordArray(dto.slots).map(mapSlot),
    displayFramework,
    readRecordArray(sourceMappings)
  )

  return {
    preparationId: dto.preparationId ?? dto.preparation_id ?? '',
    status: normalizeStatus(dto.status),
    projectId: dto.projectId ?? dto.project_id ?? null,
    benchmarkAnalysisId: dto.benchmarkAnalysisId ?? dto.benchmark_analysis_id ?? null,
    createdAt: parseOptionalDate(dto.createdAt ?? dto.created_at),
    updatedAt: parseOptionalDate(dto.updatedAt ?? dto.updated_at),
    result: displayFramework.length > 0 || slots.length > 0 || sceneAdaptationDrafts.length > 0 || fixedOverlayNote
      ? {
        displayFramework,
        slots,
        sceneAdaptationDrafts,
        fixedOverlayNote,
        sourceMappings,
        generationContext: dto.generationContext ?? dto.generation_context ?? null,
      }
      : null,
  }
}
