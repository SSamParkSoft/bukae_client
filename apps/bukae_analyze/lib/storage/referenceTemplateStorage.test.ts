import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
  patchStoredReferenceTemplateDraft,
  subscribeReferenceTemplateDraftChanges,
  storeReferenceTemplatePreparation,
} from './referenceTemplateStorage'

class FakeLocalStorage {
  private readonly values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }

  key(index: number): string | null {
    return Array.from(this.values.keys())[index] ?? null
  }
}

class FakeWindow {
  readonly localStorage = new FakeLocalStorage()
  private readonly listeners = new Map<string, Set<(event: Event) => void>>()

  addEventListener(type: string, listener: (event: Event) => void): void {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }

  removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  dispatchEvent(event: Event): boolean {
    this.listeners.get(event.type)?.forEach((listener) => {
      listener(event)
    })
    return true
  }
}

describe('referenceTemplateStorage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new FakeWindow())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stores selected mode and slot values per project', () => {
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
      slotValues: { slotA: '브랜드 톤' },
    })

    expect(getStoredReferenceTemplateDraft('project-a')?.selectedCreationMode).toBe('reference_template')
    expect(getStoredReferenceTemplateDraft('project-a')?.slotValues.slotA).toBe('브랜드 톤')
    expect(getStoredReferenceTemplateDraft('project-b')).toBeNull()
  })

  it('notifies subscribers when draft changes', () => {
    const onStoreChange = vi.fn()
    const unsubscribe = subscribeReferenceTemplateDraftChanges(onStoreChange)

    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_template',
    })

    expect(onStoreChange).toHaveBeenCalledTimes(1)

    unsubscribe()
    patchStoredReferenceTemplateDraft('project-a', {
      selectedCreationMode: 'reference_mood',
    })

    expect(onStoreChange).toHaveBeenCalledTimes(1)
  })

  it('builds generation payload from completed preparation state', () => {
    const draft = storeReferenceTemplatePreparation('project-a', {
      preparationId: 'prep-a',
      status: 'completed',
      projectId: 'project-a',
      benchmarkAnalysisId: 'analysis-a',
      createdAt: null,
      updatedAt: null,
      result: {
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '원문' }],
        slots: [{
          slotId: 'slot-a',
          label: '제품명',
          guide: '제품명을 입력해주세요.',
          originalText: '원문 제품',
          source: 'ai',
        }],
        sourceMappings: [],
        generationContext: { source: 'preparation' },
      },
    })

    const payload = buildReferenceTemplateGenerationPayload(draft)

    expect(payload?.preparationId).toBe('prep-a')
    expect(payload?.aiSlots).toHaveLength(1)
    expect(payload?.generationContext).toEqual({ source: 'preparation' })
  })
})
