import type {
  CreationMode,
  ReferenceTemplateAdaptedScene,
  ReferenceTemplateFinalScriptScene,
  ReferenceTemplateFixedOverlayNote,
  ReferenceTemplateGenerationPayload,
  ReferenceTemplatePreparation,
  ReferenceTemplatePreparationResult,
  ReferenceTemplatePreparationStatus,
  ReferenceTemplateScriptSourceChoice,
  ReferenceTemplateReplacementDirective,
  ReferenceTemplateSceneAdaptationDraft,
  ReferenceTemplateSceneNote,
  ReferenceTemplateSlot,
  ReferenceTemplateVisualReference,
} from '@/lib/types/domain'

const STORAGE_PREFIX = 'bukae_analyze:reference-template:'
const STORAGE_VERSION = 1
const REFERENCE_TEMPLATE_DRAFT_CHANGE_EVENT = 'bukae_analyze:reference-template-draft-change'
const SLOT_PLACEHOLDER_PATTERN = /(\[[^\[\]\n]{1,24}\])/g

export type ReferenceTemplateEditHistoryItem =
  | {
    type: 'custom_slot_added'
    slotId: string
  }
  | {
    type: 'framework_text_removed'
    blockId: string
    previousBody: string
    previousSlotIds?: string[]
    removedText?: string
  }
  | {
    type: 'framework_block_removed'
    block: ReferenceTemplatePreparationResult['displayFramework'][number]
    index: number
  }

export interface ReferenceTemplateDraft {
  selectedCreationMode: CreationMode | null
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice | null
  preparationId: string | null
  status: ReferenceTemplatePreparationStatus
  result: ReferenceTemplatePreparationResult | null
  originalDisplayFramework: ReferenceTemplatePreparationResult['displayFramework']
  sceneAdaptationDrafts: ReferenceTemplateSceneAdaptationDraft[]
  aiSlots: ReferenceTemplateSlot[]
  customSlots: ReferenceTemplateSlot[]
  slotValues: Record<string, string>
  editHistory: ReferenceTemplateEditHistoryItem[]
  updatedAt: string
}

const EMPTY_REFERENCE_TEMPLATE_DRAFT: ReferenceTemplateDraft = {
  selectedCreationMode: null,
  scriptSourceChoice: null,
  preparationId: null,
  status: 'idle',
  result: null,
  originalDisplayFramework: [],
  sceneAdaptationDrafts: [],
  aiSlots: [],
  customSlots: [],
  slotValues: {},
  editHistory: [],
  updatedAt: '',
}

interface StoredReferenceTemplateDraft extends ReferenceTemplateDraft {
  version: typeof STORAGE_VERSION
  projectId: string
}

const draftSnapshotCache = new Map<string, {
  raw: string
  draft: ReferenceTemplateDraft
}>()

function getStorageKey(projectId: string): string {
  return `${STORAGE_PREFIX}${projectId}`
}

function projectIdFromStorageKey(key: string): string {
  return key.slice(STORAGE_PREFIX.length)
}

function cacheDraftSnapshot(
  projectId: string,
  raw: string,
  draft: ReferenceTemplateDraft
): ReferenceTemplateDraft {
  draftSnapshotCache.set(projectId, { raw, draft })
  return draft
}

function clearDraftSnapshotCacheForKey(key: string): void {
  if (!key.startsWith(STORAGE_PREFIX)) return
  draftSnapshotCache.delete(projectIdFromStorageKey(key))
}

function emitReferenceTemplateDraftChange(): void {
  if (typeof window === 'undefined') return

  window.dispatchEvent(new Event(REFERENCE_TEMPLATE_DRAFT_CHANGE_EVENT))
}

export function subscribeReferenceTemplateDraftChanges(
  onStoreChange: () => void
): () => void {
  if (typeof window === 'undefined') return () => {}

  const handleStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(STORAGE_PREFIX)) {
      clearDraftSnapshotCacheForKey(event.key)
      onStoreChange()
    }
  }

  window.addEventListener(REFERENCE_TEMPLATE_DRAFT_CHANGE_EVENT, onStoreChange)
  window.addEventListener('storage', handleStorage)

  return () => {
    window.removeEventListener(REFERENCE_TEMPLATE_DRAFT_CHANGE_EVENT, onStoreChange)
    window.removeEventListener('storage', handleStorage)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isCreationMode(value: unknown): value is CreationMode {
  return value === 'reference_template' || value === 'reference_mood'
}

function isScriptSourceChoice(value: unknown): value is ReferenceTemplateScriptSourceChoice {
  return value === 'subtitle' || value === 'narration'
}

function isStatus(value: unknown): value is ReferenceTemplatePreparationStatus {
  return (
    value === 'idle' ||
    value === 'pending' ||
    value === 'running' ||
    value === 'completed' ||
    value === 'failed' ||
    value === 'unknown'
  )
}

function parseSlot(value: unknown): ReferenceTemplateSlot | null {
  if (!isRecord(value)) return null
  if (typeof value.slotId !== 'string' || typeof value.label !== 'string') return null

  return {
    slotId: value.slotId,
    label: value.label,
    guide: typeof value.guide === 'string' ? value.guide : '',
    originalText: typeof value.originalText === 'string' ? value.originalText : '',
    reason: typeof value.reason === 'string' ? value.reason : undefined,
    source: value.source === 'custom' ? 'custom' : 'ai',
  }
}

function parseStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim())
    : []
}

function parseEditableOverlayText(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim())
    : []
}

function parseString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function parseNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

function parseSceneNote(value: unknown): ReferenceTemplateSceneNote {
  const record = isRecord(value) ? value : {}
  return {
    sceneRole: parseString(record.sceneRole),
    referenceDevice: parseString(record.referenceDevice),
    adaptationGuidance: parseString(record.adaptationGuidance),
    sourceSpecificElements: parseStringArray(record.sourceSpecificElements),
  }
}

function parseVisualReference(value: unknown): ReferenceTemplateVisualReference {
  const record = isRecord(value) ? value : {}
  return {
    visualRole: parseString(record.visualRole),
    subjectFocus: parseString(record.subjectFocus),
    shotComposition: parseString(record.shotComposition),
    cameraDistance: parseString(record.cameraDistance),
    cameraMovement: parseString(record.cameraMovement),
    keyAction: parseString(record.keyAction),
    pacingNote: parseString(record.pacingNote),
    avoidCopyingSpecifics: parseStringArray(record.avoidCopyingSpecifics),
  }
}

function parseFixedOverlayNote(value: unknown): ReferenceTemplateFixedOverlayNote | null {
  if (!isRecord(value)) return null
  const note = {
    cardRole: parseString(value.cardRole ?? value.card_role),
    editingGuidance: parseString(value.editingGuidance ?? value.editing_guidance),
    sourceSpecificElements: parseStringArray(value.sourceSpecificElements ?? value.source_specific_elements),
  }
  return note.cardRole || note.editingGuidance || note.sourceSpecificElements.length > 0 ? note : null
}

function parseSceneAdaptationDraft(value: unknown, index: number): ReferenceTemplateSceneAdaptationDraft | null {
  if (!isRecord(value)) return null
  const referenceScript = normalizeFrameworkBody(parseString(value.referenceScript))
  const editableScript = normalizeFrameworkBody(parseString(value.editableScript) || referenceScript)
  const sceneCore = normalizeFrameworkBody(parseString(value.sceneCore))
  const overlayText = parseStringArray(
    value.overlayText
    ?? value.overlay_text
    ?? value.globalOverlayText
    ?? value.global_overlay_text
  )
  const editableOverlayText = parseEditableOverlayText(
    value.editableOverlayText
    ?? value.editable_overlay_text
    ?? value.finalOverlayText
    ?? value.final_overlay_text
  )
  if (!referenceScript && !sceneCore) return null

  return {
    sceneNumber: parseNumber(value.sceneNumber, index + 1),
    role: parseString(value.role) || `Scene ${index + 1}`,
    timeRange: parseString(value.timeRange),
    sceneCore,
    referenceScript,
    editableScript,
    overlayText,
    editableOverlayText: editableOverlayText.length > 0 ? editableOverlayText : overlayText,
    note: parseSceneNote(value.note),
    visualReference: parseVisualReference(value.visualReference),
  }
}

function parseSceneAdaptationDrafts(value: unknown): ReferenceTemplateSceneAdaptationDraft[] {
  return Array.isArray(value)
    ? value
      .map(parseSceneAdaptationDraft)
      .filter((scene): scene is ReferenceTemplateSceneAdaptationDraft => Boolean(scene))
    : []
}

function normalizeFrameworkBody(value: string): string {
  return value
    .replace(/^스크립트\s*:\s*/i, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim()
}

function normalizePlaceholderToken(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const innerText = trimmed.replace(/^\[|\]$/g, '').trim()
  if (!innerText) return null

  return `[${innerText}]`
}

function isSlotStillPresentInBody(slot: ReferenceTemplateSlot, body: string): boolean {
  const originalText = slot.originalText.trim()
  if (originalText && body.includes(originalText)) return true

  return [slot.label, slot.originalText]
    .map(normalizePlaceholderToken)
    .some((token) => Boolean(token && body.includes(token)))
}

function getSlotPlaceholderTokens(slot: ReferenceTemplateSlot): string[] {
  return [slot.label, slot.originalText]
    .map(normalizePlaceholderToken)
    .filter((token): token is string => Boolean(token))
}

function formatNumberedPlaceholder(token: string, occurrence: number, total: number): string {
  if (total <= 1) return token

  const innerText = token.replace(/^\[|\]$/g, '').trim()
  return `[${innerText} ${occurrence}]`
}

function buildSlotDisplayLabels(slots: ReferenceTemplateSlot[]): Map<string, string> {
  const baseLabels = slots.map((slot) => normalizePlaceholderToken(slot.label) ?? slot.label)
  const totals = baseLabels.reduce((acc, label) => {
    acc.set(label, (acc.get(label) ?? 0) + 1)
    return acc
  }, new Map<string, number>())
  const occurrences = new Map<string, number>()
  const labels = new Map<string, string>()

  slots.forEach((slot, index) => {
    const baseLabel = baseLabels[index] ?? slot.label
    const occurrence = (occurrences.get(baseLabel) ?? 0) + 1
    occurrences.set(baseLabel, occurrence)
    labels.set(slot.slotId, formatNumberedPlaceholder(baseLabel, occurrence, totals.get(baseLabel) ?? 1))
  })

  return labels
}

function buildPlaceholderTotals(
  blocks: ReferenceTemplatePreparationResult['displayFramework'],
  slotPlaceholderCandidates: Set<string>
): Map<string, number> {
  const totals = new Map<string, number>()

  blocks.forEach((block) => {
    block.body.split(SLOT_PLACEHOLDER_PATTERN).forEach((part) => {
      SLOT_PLACEHOLDER_PATTERN.lastIndex = 0
      if (!slotPlaceholderCandidates.has(part)) return
      totals.set(part, (totals.get(part) ?? 0) + 1)
    })
  })

  return totals
}

function buildDisplayFrameworkBodies(
  blocks: ReferenceTemplatePreparationResult['displayFramework'],
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>
): string[] {
  const slotPlaceholderCandidates = new Set(slots.flatMap(getSlotPlaceholderTokens))
  const placeholderTotals = buildPlaceholderTotals(blocks, slotPlaceholderCandidates)
  const placeholderOccurrences = new Map<string, number>()
  const slotDisplayLabels = buildSlotDisplayLabels(slots)

  return blocks.map((block) => block.body.split(SLOT_PLACEHOLDER_PATTERN).map((part) => {
    SLOT_PLACEHOLDER_PATTERN.lastIndex = 0
    if (!slotPlaceholderCandidates.has(part)) return part

    const occurrence = (placeholderOccurrences.get(part) ?? 0) + 1
    placeholderOccurrences.set(part, occurrence)
    const blockSlots = block.slotIds?.length
      ? block.slotIds
        .map((slotId) => slots.find((slot) => slot.slotId === slotId))
        .filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
      : slots
    const matchingSlots = blockSlots.filter((slot) => getSlotPlaceholderTokens(slot).includes(part))
    const slot = matchingSlots[occurrence - 1] ?? matchingSlots[0]
    const replacement = slot ? slotValues[slot.slotId]?.trim() : ''

    return replacement || (slot ? slotDisplayLabels.get(slot.slotId) : null)
      || formatNumberedPlaceholder(part, occurrence, placeholderTotals.get(part) ?? 1)
  }).join(''))
}

function getSlotDisplayText(
  slot: ReferenceTemplateSlot | undefined,
  slotDisplayLabels: Map<string, string>,
  slotValues: Record<string, string>
): string {
  if (!slot) return ''

  return slotValues[slot.slotId]?.trim() || slotDisplayLabels.get(slot.slotId) || slot.label
}

interface VisibleBodyRange {
  visibleStart: number
  visibleEnd: number
  sourceStart: number
  sourceEnd: number
}

interface VisibleBodyMapping {
  body: string
  ranges: VisibleBodyRange[]
}

function appendVisibleMappedText(
  mapping: VisibleBodyMapping,
  visibleText: string,
  sourceStart: number,
  sourceEnd: number
): void {
  if (!visibleText) return

  const visibleStart = mapping.body.length
  mapping.body += visibleText
  mapping.ranges.push({
    visibleStart,
    visibleEnd: mapping.body.length,
    sourceStart,
    sourceEnd,
  })
}

function findNextSlotTextMatch(
  text: string,
  literalMatchSlots: ReferenceTemplateSlot[],
  fromIndex: number
): { index: number; slot: ReferenceTemplateSlot } | null {
  let match: { index: number; slot: ReferenceTemplateSlot } | null = null

  literalMatchSlots.forEach((slot) => {
    const value = slot.originalText.trim()
    if (!value) return
    const index = text.indexOf(value, fromIndex)
    if (index < 0) return
    if (!match || index < match.index || (index === match.index && value.length > match.slot.originalText.length)) {
      match = { index, slot }
    }
  })

  return match
}

function appendLiteralSlotMappedText(
  mapping: VisibleBodyMapping,
  part: string,
  partSourceStart: number,
  literalMatchSlots: ReferenceTemplateSlot[],
  slotDisplayLabels: Map<string, string>,
  slotValues: Record<string, string>
): void {
  if (literalMatchSlots.length === 0) {
    appendVisibleMappedText(mapping, part, partSourceStart, partSourceStart + part.length)
    return
  }

  let cursor = 0

  while (cursor < part.length) {
    const match = findNextSlotTextMatch(part, literalMatchSlots, cursor)
    if (!match) {
      appendVisibleMappedText(mapping, part.slice(cursor), partSourceStart + cursor, partSourceStart + part.length)
      break
    }

    if (match.index > cursor) {
      appendVisibleMappedText(
        mapping,
        part.slice(cursor, match.index),
        partSourceStart + cursor,
        partSourceStart + match.index
      )
    }

    appendVisibleMappedText(
      mapping,
      getSlotDisplayText(match.slot, slotDisplayLabels, slotValues),
      partSourceStart + match.index,
      partSourceStart + match.index + match.slot.originalText.length
    )
    cursor = match.index + match.slot.originalText.length
  }
}

function buildVisibleFrameworkBodyMappings(
  blocks: ReferenceTemplatePreparationResult['displayFramework'],
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>
): VisibleBodyMapping[] {
  const slotPlaceholderCandidates = new Set(slots.flatMap(getSlotPlaceholderTokens))
  const placeholderTotals = buildPlaceholderTotals(blocks, slotPlaceholderCandidates)
  const placeholderOccurrences = new Map<string, number>()
  const slotDisplayLabels = buildSlotDisplayLabels(slots)
  const literalMatchSlots = slots
    .filter((slot) => slot.originalText.trim())
    .sort((a, b) => b.originalText.length - a.originalText.length)

  return blocks.map((block) => {
    const mapping: VisibleBodyMapping = { body: '', ranges: [] }
    let sourceCursor = 0

    block.body.split(SLOT_PLACEHOLDER_PATTERN).forEach((part) => {
      SLOT_PLACEHOLDER_PATTERN.lastIndex = 0
      const sourceStart = sourceCursor
      const sourceEnd = sourceStart + part.length
      sourceCursor = sourceEnd

      if (!slotPlaceholderCandidates.has(part)) {
        appendLiteralSlotMappedText(
          mapping,
          part,
          sourceStart,
          literalMatchSlots,
          slotDisplayLabels,
          slotValues
        )
        return
      }

      const occurrence = (placeholderOccurrences.get(part) ?? 0) + 1
      placeholderOccurrences.set(part, occurrence)
      const blockSlots = block.slotIds?.length
        ? block.slotIds
          .map((slotId) => slots.find((slot) => slot.slotId === slotId))
          .filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
        : slots
      const matchingSlots = blockSlots.filter((slot) => getSlotPlaceholderTokens(slot).includes(part))
      const slot = matchingSlots[occurrence - 1] ?? matchingSlots[0]
      const displayText = getSlotDisplayText(slot, slotDisplayLabels, slotValues)
        || formatNumberedPlaceholder(part, occurrence, placeholderTotals.get(part) ?? 1)

      appendVisibleMappedText(mapping, displayText, sourceStart, sourceEnd)
    })

    return mapping
  })
}

function removeVisibleTextFromCanonicalBody(
  body: string,
  mapping: VisibleBodyMapping,
  selectedText: string
): string | null {
  const index = mapping.body.indexOf(selectedText)
  if (index < 0) return null

  const visibleEnd = index + selectedText.length
  const matchedRanges = mapping.ranges.filter((range) => (
    range.visibleEnd > index && range.visibleStart < visibleEnd
  ))
  if (matchedRanges.length === 0) return null

  const firstRange = matchedRanges[0]
  const lastRange = matchedRanges.at(-1)
  if (!firstRange || !lastRange) return null

  const getSourceStart = (range: VisibleBodyRange, visibleIndex: number) => {
    const visibleLength = range.visibleEnd - range.visibleStart
    const sourceLength = range.sourceEnd - range.sourceStart
    return visibleLength === sourceLength
      ? range.sourceStart + Math.max(0, visibleIndex - range.visibleStart)
      : range.sourceStart
  }
  const getSourceEnd = (range: VisibleBodyRange, visibleIndex: number) => {
    const visibleLength = range.visibleEnd - range.visibleStart
    const sourceLength = range.sourceEnd - range.sourceStart
    return visibleLength === sourceLength
      ? range.sourceStart + Math.max(0, visibleIndex - range.visibleStart)
      : range.sourceEnd
  }

  const sourceStart = getSourceStart(firstRange, index)
  const sourceEnd = getSourceEnd(lastRange, visibleEnd)
  if (typeof sourceStart !== 'number' || typeof sourceEnd !== 'number' || sourceStart > sourceEnd) {
    return null
  }

  return normalizeFrameworkBody(`${body.slice(0, sourceStart)}${body.slice(sourceEnd)}`)
}

function syncFrameworkBlockSlotIdsWithBody(
  block: ReferenceTemplatePreparationResult['displayFramework'][number],
  slots: ReferenceTemplateSlot[]
): ReferenceTemplatePreparationResult['displayFramework'][number] {
  if (!block.slotIds?.length) return block

  const body = normalizeFrameworkBody(block.body)
  if (!body) {
    const { slotIds: _slotIds, ...rest } = block
    return rest
  }

  const nextSlotIds = block.slotIds.filter((slotId) => {
    const slot = slots.find((candidate) => candidate.slotId === slotId)
    return slot ? isSlotStillPresentInBody(slot, body) : true
  })
  if (nextSlotIds.length === block.slotIds.length) return block

  const { slotIds: _slotIds, ...rest } = block
  return nextSlotIds.length > 0 ? { ...rest, slotIds: nextSlotIds } : rest
}

function removeTextFromBody(body: string, text: string): string {
  const target = text.trim()
  if (!target) return normalizeFrameworkBody(body)

  return normalizeFrameworkBody(body.replace(target, ''))
}

function isMeaningfulFrameworkBody(body: string): boolean {
  return /[\p{L}\p{N}]/u.test(body)
}

function normalizeFrameworkBlockAfterTextRemoval(
  block: ReferenceTemplatePreparationResult['displayFramework'][number],
  slots: ReferenceTemplateSlot[]
): ReferenceTemplatePreparationResult['displayFramework'][number] {
  const normalizedBody = normalizeFrameworkBody(block.body)
  const body = isMeaningfulFrameworkBody(normalizedBody) ? normalizedBody : ''

  return syncFrameworkBlockSlotIdsWithBody({
    ...block,
    body,
  }, slots)
}

function replaceAllLiteral(value: string, search: string, replacement: string): string {
  if (!search) return value

  return value.split(search).join(replacement)
}

function applySlotValuesToFrameworkBody(
  body: string,
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>,
  blockSlotIds?: string[]
): string {
  const blockSlots = blockSlotIds?.length
    ? blockSlotIds
      .map((slotId) => slots.find((slot) => slot.slotId === slotId))
      .filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
    : slots
  const slotPlaceholderCandidates = new Set(slots.flatMap(getSlotPlaceholderTokens))
  const placeholderOccurrences = new Map<string, number>()

  return normalizeFrameworkBody(body).split(SLOT_PLACEHOLDER_PATTERN).map((part) => {
    SLOT_PLACEHOLDER_PATTERN.lastIndex = 0
    if (slotPlaceholderCandidates.has(part)) {
      const occurrence = (placeholderOccurrences.get(part) ?? 0) + 1
      placeholderOccurrences.set(part, occurrence)
      const matchingSlots = blockSlots.filter((slot) => getSlotPlaceholderTokens(slot).includes(part))
      const slot = matchingSlots[occurrence - 1] ?? matchingSlots[0]
      if (!slot) return part
      return slotValues[slot.slotId]?.trim() || slot.originalText.trim() || part
    }

    return slots.reduce((nextBody, slot) => {
      const replacement = slotValues[slot.slotId]?.trim()
      if (!replacement) return nextBody

      const originalText = slot.originalText.trim()
      return originalText ? replaceAllLiteral(nextBody, originalText, replacement) : nextBody
    }, part)
  }).join('')
}

function parseFrameworkBlock(value: unknown): ReferenceTemplatePreparationResult['displayFramework'][number] | null {
  if (!isRecord(value)) return null
  if (typeof value.blockId !== 'string' || typeof value.title !== 'string' || typeof value.body !== 'string') {
    return null
  }

  return {
    blockId: value.blockId,
    title: value.title,
    body: normalizeFrameworkBody(value.body),
    ...(parseStringArray(value.slotIds).length > 0 ? { slotIds: parseStringArray(value.slotIds) } : {}),
    ...(isRecord(value.transition) ? { transition: value.transition as never } : {}),
  }
}

function parseDisplayFramework(value: unknown): ReferenceTemplatePreparationResult['displayFramework'] {
  return Array.isArray(value)
    ? value.map(parseFrameworkBlock).filter((block): block is ReferenceTemplatePreparationResult['displayFramework'][number] => Boolean(block))
    : []
}

function normalizeDisplayFramework(
  blocks: ReferenceTemplatePreparationResult['displayFramework']
): ReferenceTemplatePreparationResult['displayFramework'] {
  return blocks.map((block) => ({
    ...block,
    body: normalizeFrameworkBody(block.body),
  }))
}

const SCENE_SCRIPT_FIELD_KEYS = [
  'spokenTranscript',
  'spoken_transcript',
  'script',
  'displayScript',
  'display_script',
  'audioScript',
  'audio_script',
  'narration',
  'subtitle',
  'subtitleText',
  'subtitle_text',
  'body',
  'content',
  'text',
]

function getSceneOutlineId(scene: Record<string, unknown>): string | null {
  const sceneId = scene.sceneId ?? scene.scene_id ?? scene.blockId ?? scene.block_id ?? scene.id
  return typeof sceneId === 'string' ? sceneId : null
}

function syncSceneOutlineItemWithFramework(
  scene: unknown,
  frameworkById: Map<string, ReferenceTemplatePreparationResult['displayFramework'][number]>
): unknown {
  if (!isRecord(scene)) return scene

  const sceneId = getSceneOutlineId(scene)
  if (!sceneId) return scene

  const frameworkBlock = frameworkById.get(sceneId)
  if (!frameworkBlock) return null

  const body = normalizeFrameworkBody(frameworkBlock.body)
  const syncedScene = { ...scene }

  SCENE_SCRIPT_FIELD_KEYS.forEach((key) => {
    if (key in syncedScene) {
      syncedScene[key] = body
    }
  })

  return syncedScene
}

function syncGenerationContextWithDisplayFramework(
  generationContext: Record<string, unknown> | null | undefined,
  displayFramework: ReferenceTemplatePreparationResult['displayFramework']
): Record<string, unknown> | null {
  if (!generationContext) return null

  const frameworkById = new Map(displayFramework.map((block) => [block.blockId, block]))
  const nextContext = { ...generationContext }
  const sceneOutline = nextContext.sceneOutline ?? nextContext.scene_outline

  const syncSceneOutline = (scenes: unknown[]): unknown[] => scenes
    .map((scene) => syncSceneOutlineItemWithFramework(scene, frameworkById))
    .filter((scene) => scene !== null)

  if (Array.isArray(sceneOutline)) {
    nextContext.sceneOutline = syncSceneOutline(sceneOutline)
  } else if (isRecord(sceneOutline) && Array.isArray(sceneOutline.scenes)) {
    nextContext.sceneOutline = {
      ...sceneOutline,
      scenes: syncSceneOutline(sceneOutline.scenes),
    }
  }

  if ('scene_outline' in nextContext) {
    delete nextContext.scene_outline
  }

  return nextContext
}

function parseEditHistoryItem(value: unknown): ReferenceTemplateEditHistoryItem | null {
  if (!isRecord(value)) return null

  if (value.type === 'custom_slot_added' && typeof value.slotId === 'string') {
    return {
      type: 'custom_slot_added',
      slotId: value.slotId,
    }
  }

  if (
    value.type === 'framework_text_removed' &&
    typeof value.blockId === 'string' &&
    typeof value.previousBody === 'string'
  ) {
    return {
      type: 'framework_text_removed',
      blockId: value.blockId,
      previousBody: normalizeFrameworkBody(value.previousBody),
      previousSlotIds: Array.isArray(value.previousSlotIds)
        ? parseStringArray(value.previousSlotIds)
        : undefined,
      removedText: typeof value.removedText === 'string'
        ? normalizeFrameworkBody(value.removedText)
        : undefined,
    }
  }

  if (
    value.type === 'framework_block_removed' &&
    typeof value.index === 'number'
  ) {
    const block = parseFrameworkBlock(value.block)
    if (!block) return null

    return {
      type: 'framework_block_removed',
      block,
      index: Math.max(0, Math.floor(value.index)),
    }
  }

  return null
}

function normalizeCustomSlotLabels(slots: ReferenceTemplateSlot[]): ReferenceTemplateSlot[] {
  return slots.map((slot, index) => {
    if (slot.source !== 'custom') return slot
    if (/^\[사용자 지정 \d+\]$/.test(slot.label)) return slot

    return {
      ...slot,
      label: `[사용자 지정 ${index + 1}]`,
    }
  })
}

function dedupeCustomSlots(slots: ReferenceTemplateSlot[]): ReferenceTemplateSlot[] {
  const seen = new Set<string>()
  const uniqueSlots: ReferenceTemplateSlot[] = []

  slots.forEach((slot) => {
    if (slot.source !== 'custom') {
      uniqueSlots.push(slot)
      return
    }

    const key = slot.originalText.trim()
    if (!key || seen.has(key)) return
    seen.add(key)
    uniqueSlots.push(slot)
  })

  return normalizeCustomSlotLabels(uniqueSlots)
}

function parseDraft(value: unknown, projectId: string): ReferenceTemplateDraft | null {
  if (!isRecord(value)) return null
  if (value.version !== STORAGE_VERSION) return null
  if (value.projectId !== projectId) return null

  const customSlots = Array.isArray(value.customSlots)
    ? value.customSlots.map(parseSlot).filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
    : []
  const aiSlots = Array.isArray(value.aiSlots)
    ? value.aiSlots.map(parseSlot).filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
    : []
  const visibleSlots = [...aiSlots, ...dedupeCustomSlots(customSlots)]
  const result = isRecord(value.result)
    ? {
      ...(value.result as unknown as ReferenceTemplatePreparationResult),
      displayFramework: normalizeDisplayFramework(
        (value.result as unknown as ReferenceTemplatePreparationResult).displayFramework ?? []
      ).map((block) => syncFrameworkBlockSlotIdsWithBody(block, visibleSlots)),
      sceneAdaptationDrafts: parseSceneAdaptationDrafts(
        (value.result as unknown as ReferenceTemplatePreparationResult).sceneAdaptationDrafts
      ),
      fixedOverlayNote: parseFixedOverlayNote(
        (value.result as Record<string, unknown>).fixedOverlayNote
        ?? (value.result as Record<string, unknown>).fixed_overlay_note
      ),
    }
    : null
  const originalDisplayFramework = parseDisplayFramework(value.originalDisplayFramework)

  return {
    selectedCreationMode: isCreationMode(value.selectedCreationMode)
      ? value.selectedCreationMode
      : null,
    scriptSourceChoice: isScriptSourceChoice(value.scriptSourceChoice)
      ? value.scriptSourceChoice
      : null,
    preparationId: typeof value.preparationId === 'string' ? value.preparationId : null,
    status: isStatus(value.status) ? value.status : 'idle',
    result,
    sceneAdaptationDrafts: (
      parseSceneAdaptationDrafts(value.sceneAdaptationDrafts).length > 0
        ? parseSceneAdaptationDrafts(value.sceneAdaptationDrafts)
        : result?.sceneAdaptationDrafts ?? []
    )
      .map((scene) => {
        const sourceScene = result?.sceneAdaptationDrafts.find((candidate) => (
          candidate.sceneNumber === scene.sceneNumber
        ))
        return {
          ...(sourceScene ?? scene),
          editableScript: scene.editableScript,
          editableOverlayText: scene.editableOverlayText,
        }
      }),
    originalDisplayFramework: originalDisplayFramework.length > 0
      ? originalDisplayFramework
      : result?.displayFramework ?? [],
    aiSlots,
    customSlots: dedupeCustomSlots(customSlots),
    slotValues: isRecord(value.slotValues)
      ? Object.fromEntries(
        Object.entries(value.slotValues).filter((entry): entry is [string, string] => (
          typeof entry[1] === 'string'
        ))
      )
      : {},
    editHistory: Array.isArray(value.editHistory)
      ? value.editHistory
        .map(parseEditHistoryItem)
        .filter((item): item is ReferenceTemplateEditHistoryItem => Boolean(item))
      : [],
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
  }
}

function writeDraft(projectId: string, draft: ReferenceTemplateDraft): void {
  if (typeof window === 'undefined') return

  try {
    const snapshot: StoredReferenceTemplateDraft = {
      ...draft,
      customSlots: dedupeCustomSlots(draft.customSlots),
      version: STORAGE_VERSION,
      projectId,
      updatedAt: new Date().toISOString(),
    }
    const raw = JSON.stringify(snapshot)
    window.localStorage.setItem(getStorageKey(projectId), raw)
    const parsedDraft = parseDraft(snapshot, projectId)
    if (parsedDraft) {
      cacheDraftSnapshot(projectId, raw, parsedDraft)
    }
    emitReferenceTemplateDraftChange()
  } catch {
    return
  }
}

export function getStoredReferenceTemplateDraft(projectId: string): ReferenceTemplateDraft | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(getStorageKey(projectId))
    if (!raw) return null
    const cached = draftSnapshotCache.get(projectId)
    if (cached?.raw === raw) return cached.draft
    const parsedDraft = parseDraft(JSON.parse(raw), projectId)
    return parsedDraft ? cacheDraftSnapshot(projectId, raw, parsedDraft) : null
  } catch {
    return null
  }
}

export function patchStoredReferenceTemplateDraft(
  projectId: string,
  patch: Partial<ReferenceTemplateDraft>
): ReferenceTemplateDraft {
  const current = getStoredReferenceTemplateDraft(projectId) ?? EMPTY_REFERENCE_TEMPLATE_DRAFT
  const next = {
    ...current,
    ...patch,
  }
  writeDraft(projectId, next)
  return next
}

export function setReferenceTemplateScriptSourceChoice(
  projectId: string,
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice
): ReferenceTemplateDraft {
  return patchStoredReferenceTemplateDraft(projectId, {
    selectedCreationMode: 'reference_template',
    scriptSourceChoice,
  })
}

export function storeReferenceTemplatePreparation(
  projectId: string,
  preparation: ReferenceTemplatePreparation
): ReferenceTemplateDraft {
  return patchStoredReferenceTemplateDraft(projectId, {
    selectedCreationMode: 'reference_template',
    preparationId: preparation.preparationId || null,
    status: preparation.status,
    result: preparation.result
      ? {
        ...preparation.result,
        displayFramework: normalizeDisplayFramework(preparation.result.displayFramework),
        sceneAdaptationDrafts: preparation.result.sceneAdaptationDrafts ?? [],
      }
      : preparation.result,
    sceneAdaptationDrafts: preparation.result?.sceneAdaptationDrafts ?? [],
    originalDisplayFramework: normalizeDisplayFramework(preparation.result?.displayFramework ?? []),
    aiSlots: preparation.result?.slots ?? [],
    editHistory: [],
  })
}

export function updateReferenceTemplateSceneEditableScript(
  projectId: string,
  sceneNumber: number,
  editableScript: string
): ReferenceTemplateDraft | null {
  const current = getStoredReferenceTemplateDraft(projectId)
  if (!current) return null
  const sceneAdaptationDrafts = current.sceneAdaptationDrafts.map((scene) => (
    scene.sceneNumber === sceneNumber
      ? { ...scene, editableScript }
      : scene
  ))

  return patchStoredReferenceTemplateDraft(projectId, { sceneAdaptationDrafts })
}

export function updateReferenceTemplateSceneEditableOverlayText(
  projectId: string,
  sceneNumber: number,
  editableOverlayText: string[]
): ReferenceTemplateDraft | null {
  const current = getStoredReferenceTemplateDraft(projectId)
  if (!current) return null
  const normalizedOverlayText = editableOverlayText.map((item) => item.trim())
  const sceneAdaptationDrafts = current.sceneAdaptationDrafts.map((scene) => (
    scene.sceneNumber === sceneNumber
      ? { ...scene, editableOverlayText: normalizedOverlayText }
      : scene
  ))

  return patchStoredReferenceTemplateDraft(projectId, { sceneAdaptationDrafts })
}

function removeFirstTextOccurrence(
  blocks: ReferenceTemplatePreparationResult['displayFramework'],
  selectedText: string,
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>,
  removeEmptyBlock = false
): {
  blocks: ReferenceTemplatePreparationResult['displayFramework']
  removedBlockId: string | null
  previousBody: string
  removedBlock: ReferenceTemplatePreparationResult['displayFramework'][number] | null
  removedBlockIndex: number
} {
  const text = selectedText.trim()
  if (!text) {
    return {
      blocks,
      removedBlockId: null,
      previousBody: '',
      removedBlock: null,
      removedBlockIndex: -1,
    }
  }

  let didRemove = false
  let removedBlockId: string | null = null
  let previousBody = ''
  let removedBlock: ReferenceTemplatePreparationResult['displayFramework'][number] | null = null
  let removedBlockIndex = -1
  const visibleBodyMappings = buildVisibleFrameworkBodyMappings(blocks, slots, slotValues)
  const nextBlocks = blocks.flatMap((block, blockIndex) => {
    if (didRemove) return block

    const visibleMappedBody = visibleBodyMappings[blockIndex]
    const candidateBodies = [
      block.body,
      applySlotValuesToFrameworkBody(block.body, slots, slotValues, block.slotIds),
      buildDisplayFrameworkBodies([block], slots, slotValues)[0] ?? '',
      visibleMappedBody?.body ?? '',
    ].filter((body, index, bodies) => body && bodies.indexOf(body) === index)
    const sourceBody = candidateBodies.find((body) => body.includes(text))
    if (!sourceBody) return block

    const index = sourceBody.indexOf(text)

    didRemove = true
    removedBlockId = block.blockId
    previousBody = block.body
    removedBlock = block
    removedBlockIndex = blockIndex
    const nextBody = visibleMappedBody?.body.includes(text)
      ? removeVisibleTextFromCanonicalBody(block.body, visibleMappedBody, text)
      : normalizeFrameworkBody(`${sourceBody.slice(0, index)}${sourceBody.slice(index + text.length)}`)
    if (nextBody === null) return block

    if (removeEmptyBlock && !nextBody) return []

    return normalizeFrameworkBlockAfterTextRemoval({
      ...block,
      body: nextBody,
    }, slots)
  })

  return { blocks: nextBlocks, removedBlockId, previousBody, removedBlock, removedBlockIndex }
}

export function removeTextFromReferenceTemplateDraft(
  projectId: string,
  selectedText: string,
  options: { removeEmptyBlock?: boolean } = {}
): ReferenceTemplateDraft | null {
  const current = getStoredReferenceTemplateDraft(projectId)
  if (!current?.result) return current

  const {
    blocks,
    removedBlockId,
    previousBody,
    removedBlock,
    removedBlockIndex,
  } = removeFirstTextOccurrence(
    current.result.displayFramework,
    selectedText,
    [...current.aiSlots, ...current.customSlots],
    current.slotValues,
    options.removeEmptyBlock
  )
  if (!removedBlockId) return current
  const editHistoryItem: ReferenceTemplateEditHistoryItem = options.removeEmptyBlock && removedBlock
    ? {
      type: 'framework_block_removed',
      block: removedBlock,
      index: removedBlockIndex,
    }
    : {
      type: 'framework_text_removed',
      blockId: removedBlockId,
      previousBody,
      previousSlotIds: removedBlock?.slotIds ?? [],
      removedText: selectedText,
    }

  return patchStoredReferenceTemplateDraft(projectId, {
    result: {
      ...current.result,
      displayFramework: blocks,
    },
    editHistory: [
      ...current.editHistory,
      editHistoryItem,
    ],
  })
}

export function recordCustomSlotAddedToReferenceTemplateDraft(
  projectId: string,
  customSlot: ReferenceTemplateSlot
): ReferenceTemplateDraft {
  const current = getStoredReferenceTemplateDraft(projectId)
  const existingCustomSlots = current?.customSlots ?? []
  const duplicateSlot = existingCustomSlots.find((slot) => (
    slot.originalText.trim() === customSlot.originalText.trim()
  ))
  if (duplicateSlot) return current ?? patchStoredReferenceTemplateDraft(projectId, {})
  const customSlots = [...existingCustomSlots, customSlot]
  const slotsForVisibleBody = current
    ? [
      ...current.aiSlots,
      ...existingCustomSlots,
    ]
    : []
  const selectedText = customSlot.originalText.trim()
  const displayFramework = current?.result?.displayFramework.map((block) => {
    if (!selectedText || block.body.includes(selectedText)) return block

    const visibleBody = applySlotValuesToFrameworkBody(
      block.body,
      slotsForVisibleBody,
      current?.slotValues ?? {},
      block.slotIds
    )
    return visibleBody.includes(selectedText)
      ? normalizeFrameworkBlockAfterTextRemoval({
        ...block,
        body: visibleBody,
      }, [...current.aiSlots, ...customSlots])
      : block
  })

  return patchStoredReferenceTemplateDraft(projectId, {
    result: current?.result && displayFramework
      ? {
        ...current.result,
        displayFramework,
      }
      : current?.result ?? null,
    customSlots,
    editHistory: [
      ...(current?.editHistory ?? []),
      {
        type: 'custom_slot_added',
        slotId: customSlot.slotId,
      },
    ],
  })
}

export function undoLastReferenceTemplateDraftEdit(projectId: string): ReferenceTemplateDraft | null {
  const current = getStoredReferenceTemplateDraft(projectId)
  const lastEdit = current?.editHistory.at(-1)
  if (!current || !lastEdit) return current

  const nextHistory = current.editHistory.slice(0, -1)

  if (lastEdit.type === 'custom_slot_added') {
    const nextSlotValues = { ...current.slotValues }
    delete nextSlotValues[lastEdit.slotId]

    return patchStoredReferenceTemplateDraft(projectId, {
      customSlots: current.customSlots.filter((slot) => slot.slotId !== lastEdit.slotId),
      slotValues: nextSlotValues,
      editHistory: nextHistory,
    })
  }

  if (lastEdit.type === 'framework_block_removed') {
    if (!current.result) return current
    const displayFramework = [...current.result.displayFramework]
    displayFramework.splice(
      Math.min(lastEdit.index, displayFramework.length),
      0,
      lastEdit.block
    )

    return patchStoredReferenceTemplateDraft(projectId, {
      result: {
        ...current.result,
        displayFramework,
      },
      editHistory: nextHistory,
    })
  }

  if (!current.result) return current

  return patchStoredReferenceTemplateDraft(projectId, {
    result: {
      ...current.result,
      displayFramework: current.result.displayFramework.map((block) => {
        if (block.blockId !== lastEdit.blockId) return block
        if (!lastEdit.previousSlotIds) return { ...block, body: lastEdit.previousBody }

        const { slotIds: _slotIds, ...rest } = block
        return {
          ...rest,
          body: lastEdit.previousBody,
          ...(lastEdit.previousSlotIds && lastEdit.previousSlotIds.length > 0
            ? { slotIds: lastEdit.previousSlotIds }
            : {}),
        }
      }),
    },
    editHistory: nextHistory,
  })
}

export function resetReferenceTemplateDraftEdits(projectId: string): ReferenceTemplateDraft | null {
  const current = getStoredReferenceTemplateDraft(projectId)
  if (!current) return null

  const customSlotIds = new Set(current.customSlots.map((slot) => slot.slotId))
  const slotValues = Object.fromEntries(
    Object.entries(current.slotValues).filter(([slotId]) => !customSlotIds.has(slotId))
  )

  return patchStoredReferenceTemplateDraft(projectId, {
    result: current.result
      ? {
        ...current.result,
        displayFramework: current.originalDisplayFramework,
      }
      : current.result,
    customSlots: [],
    slotValues,
    editHistory: [],
  })
}

function applyFrameworkTextRemovalHistory(
  displayFramework: ReferenceTemplatePreparationResult['displayFramework'],
  editHistory: ReferenceTemplateEditHistoryItem[],
  slots: ReferenceTemplateSlot[]
): ReferenceTemplatePreparationResult['displayFramework'] {
  const textRemovalHistory = editHistory.filter((item): item is Extract<
    ReferenceTemplateEditHistoryItem,
    { type: 'framework_text_removed' }
  > => item.type === 'framework_text_removed' && Boolean(item.removedText?.trim()))
  if (textRemovalHistory.length === 0) return displayFramework

  return displayFramework.map((block) => {
    let nextBlock = block

    textRemovalHistory.forEach((item) => {
      if (item.blockId !== nextBlock.blockId || !item.removedText) return
      if (normalizeFrameworkBody(item.previousBody) !== normalizeFrameworkBody(nextBlock.body)) return
      const nextBody = removeTextFromBody(nextBlock.body, item.removedText)
      if (nextBody === nextBlock.body) return

      nextBlock = normalizeFrameworkBlockAfterTextRemoval({
        ...nextBlock,
        body: nextBody,
      }, slots)
    })

    return nextBlock
  })
}

export function buildReferenceTemplateFinalScriptScenes(
  displayFramework: ReferenceTemplatePreparationResult['displayFramework'],
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>
): ReferenceTemplateFinalScriptScene[] {
  return displayFramework.map((block) => ({
    sceneId: block.blockId,
    title: block.title,
    script: applySlotValuesToFrameworkBody(block.body, slots, slotValues, block.slotIds),
    ...(block.transition ? { transition: block.transition } : {}),
  }))
}

function buildReferenceTemplateReplacementDirectives(
  slots: ReferenceTemplateSlot[],
  slotValues: Record<string, string>
): ReferenceTemplateReplacementDirective[] {
  return slots.flatMap((slot) => {
    const originalText = normalizeFrameworkBody(slot.originalText)
    const replacementText = normalizeFrameworkBody(slotValues[slot.slotId] ?? '')
    if (!originalText || !replacementText || originalText === replacementText) return []

    return [{
      slotId: slot.slotId,
      label: slot.label,
      originalText,
      replacementText,
      source: slot.source,
      applyTo: ['script', 'visualGuide', 'directorComment'],
    }]
  })
}

function buildReferenceTemplateAdaptedScenes(
  sceneAdaptationDrafts: ReferenceTemplateSceneAdaptationDraft[]
): ReferenceTemplateAdaptedScene[] {
  return sceneAdaptationDrafts.map((scene) => ({
    sceneNumber: scene.sceneNumber,
    role: scene.role,
    timeRange: scene.timeRange,
    sceneCore: scene.sceneCore,
    referenceScript: scene.referenceScript,
    finalScript: scene.editableScript,
    overlayText: scene.editableOverlayText,
    note: scene.note,
    visualReference: scene.visualReference,
  }))
}

export function buildReferenceTemplateGenerationPayload(
  draft: ReferenceTemplateDraft | null
): ReferenceTemplateGenerationPayload | null {
  if (!draft || draft.selectedCreationMode !== 'reference_template') return null
  if (draft.sceneAdaptationDrafts.length > 0) {
    return {
      preparationId: draft.preparationId,
      displayFramework: [],
      finalScriptScenes: [],
      replacementDirectives: [],
      adaptedScenes: buildReferenceTemplateAdaptedScenes(draft.sceneAdaptationDrafts),
      aiSlots: [],
      customSlots: [],
      slotValues: {},
      generationContext: draft.result?.generationContext ?? {},
    }
  }

  const slots = [...draft.aiSlots, ...draft.customSlots]
  const displayFramework = applyFrameworkTextRemovalHistory(
    normalizeDisplayFramework(draft.result?.displayFramework ?? []),
    draft.editHistory,
    slots
  )

  return {
    preparationId: draft.preparationId,
    displayFramework,
    finalScriptScenes: buildReferenceTemplateFinalScriptScenes(
      displayFramework,
      slots,
      draft.slotValues
    ),
    replacementDirectives: buildReferenceTemplateReplacementDirectives(slots, draft.slotValues),
    aiSlots: draft.aiSlots,
    customSlots: draft.customSlots,
    slotValues: draft.slotValues,
    generationContext: syncGenerationContextWithDisplayFramework(
      draft.result?.generationContext,
      displayFramework
    ),
  }
}

export function clearStoredReferenceTemplateDrafts(): void {
  if (typeof window === 'undefined') return

  try {
    const keysToRemove: string[] = []

    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (key?.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(key)
      }
    }

    keysToRemove.forEach((key) => {
      window.localStorage.removeItem(key)
      clearDraftSnapshotCacheForKey(key)
    })
    emitReferenceTemplateDraftChange()
  } catch {
    return
  }
}
