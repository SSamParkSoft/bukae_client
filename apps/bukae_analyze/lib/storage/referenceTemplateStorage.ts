import type {
  CreationMode,
  ReferenceTemplateGenerationPayload,
  ReferenceTemplatePreparation,
  ReferenceTemplatePreparationResult,
  ReferenceTemplatePreparationStatus,
  ReferenceTemplateSlot,
} from '@/lib/types/domain'

const STORAGE_PREFIX = 'bukae_analyze:reference-template:'
const STORAGE_VERSION = 1
const REFERENCE_TEMPLATE_DRAFT_CHANGE_EVENT = 'bukae_analyze:reference-template-draft-change'

export interface ReferenceTemplateDraft {
  selectedCreationMode: CreationMode | null
  preparationId: string | null
  status: ReferenceTemplatePreparationStatus
  result: ReferenceTemplatePreparationResult | null
  aiSlots: ReferenceTemplateSlot[]
  customSlots: ReferenceTemplateSlot[]
  slotValues: Record<string, string>
  updatedAt: string
}

const EMPTY_REFERENCE_TEMPLATE_DRAFT: ReferenceTemplateDraft = {
  selectedCreationMode: null,
  preparationId: null,
  status: 'idle',
  result: null,
  aiSlots: [],
  customSlots: [],
  slotValues: {},
  updatedAt: '',
}

interface StoredReferenceTemplateDraft extends ReferenceTemplateDraft {
  version: typeof STORAGE_VERSION
  projectId: string
}

function getStorageKey(projectId: string): string {
  return `${STORAGE_PREFIX}${projectId}`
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
    source: value.source === 'custom' ? 'custom' : 'ai',
  }
}

function parseDraft(value: unknown, projectId: string): ReferenceTemplateDraft | null {
  if (!isRecord(value)) return null
  if (value.version !== STORAGE_VERSION) return null
  if (value.projectId !== projectId) return null

  return {
    selectedCreationMode: isCreationMode(value.selectedCreationMode)
      ? value.selectedCreationMode
      : null,
    preparationId: typeof value.preparationId === 'string' ? value.preparationId : null,
    status: isStatus(value.status) ? value.status : 'idle',
    result: isRecord(value.result)
      ? value.result as unknown as ReferenceTemplatePreparationResult
      : null,
    aiSlots: Array.isArray(value.aiSlots)
      ? value.aiSlots.map(parseSlot).filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
      : [],
    customSlots: Array.isArray(value.customSlots)
      ? value.customSlots.map(parseSlot).filter((slot): slot is ReferenceTemplateSlot => Boolean(slot))
      : [],
    slotValues: isRecord(value.slotValues)
      ? Object.fromEntries(
        Object.entries(value.slotValues).filter((entry): entry is [string, string] => (
          typeof entry[1] === 'string'
        ))
      )
      : {},
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
  }
}

function writeDraft(projectId: string, draft: ReferenceTemplateDraft): void {
  if (typeof window === 'undefined') return

  try {
    const snapshot: StoredReferenceTemplateDraft = {
      ...draft,
      version: STORAGE_VERSION,
      projectId,
      updatedAt: new Date().toISOString(),
    }
    window.localStorage.setItem(getStorageKey(projectId), JSON.stringify(snapshot))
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
    return parseDraft(JSON.parse(raw), projectId)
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

export function storeReferenceTemplatePreparation(
  projectId: string,
  preparation: ReferenceTemplatePreparation
): ReferenceTemplateDraft {
  return patchStoredReferenceTemplateDraft(projectId, {
    selectedCreationMode: 'reference_template',
    preparationId: preparation.preparationId || null,
    status: preparation.status,
    result: preparation.result,
    aiSlots: preparation.result?.slots ?? [],
  })
}

export function buildReferenceTemplateGenerationPayload(
  draft: ReferenceTemplateDraft | null
): ReferenceTemplateGenerationPayload | null {
  if (!draft || draft.selectedCreationMode !== 'reference_template') return null

  return {
    preparationId: draft.preparationId,
    displayFramework: draft.result?.displayFramework ?? [],
    aiSlots: draft.aiSlots,
    customSlots: draft.customSlots,
    slotValues: draft.slotValues,
    generationContext: draft.result?.generationContext ?? null,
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
    })
    emitReferenceTemplateDraftChange()
  } catch {
    return
  }
}
