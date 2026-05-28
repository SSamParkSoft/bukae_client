import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildReferenceTemplateGenerationPayload,
  getStoredReferenceTemplateDraft,
  patchStoredReferenceTemplateDraft,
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
