import { describe, expect, it } from 'vitest'
import {
  buildReferenceTemplatePlaceholderCandidates,
  isReferenceTemplatePlaceholder,
} from './referenceTemplateFrameworkPlaceholders'
import type { ReferenceTemplateSlot } from '@/lib/types/domain'

function slot(overrides: Partial<ReferenceTemplateSlot>): ReferenceTemplateSlot {
  return {
    slotId: 'slot-1',
    label: '',
    guide: '',
    originalText: '',
    source: 'ai',
    ...overrides,
  }
}

describe('referenceTemplateFrameworkPlaceholders', () => {
  it('matches bracket tokens only when they map to known slot candidates', () => {
    const candidates = buildReferenceTemplatePlaceholderCandidates([
      slot({ label: '후킹 문장' }),
      slot({ label: '[CTA]', originalText: '구매 링크 안내' }),
    ])

    expect(isReferenceTemplatePlaceholder('[후킹 문장]', candidates)).toBe(true)
    expect(isReferenceTemplatePlaceholder('[CTA]', candidates)).toBe(true)
    expect(isReferenceTemplatePlaceholder('[구매 링크 안내]', candidates)).toBe(true)
    expect(isReferenceTemplatePlaceholder('[1]', candidates)).toBe(false)
    expect(isReferenceTemplatePlaceholder('[웃음]', candidates)).toBe(false)
  })
})
