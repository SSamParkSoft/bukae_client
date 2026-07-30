import { describe, expect, it } from 'vitest'
import { PROMPT_PHASE_LABELS } from './prompt'

describe('reference prompt phases', () => {
  it('keeps the five prompt phases separate from result framework steps', () => {
    expect(Object.keys(PROMPT_PHASE_LABELS)).toEqual([
      'PHASE_1', 'PHASE_2', 'PHASE_3', 'PHASE_4', 'PHASE_5',
    ])
    expect(PROMPT_PHASE_LABELS.PHASE_3).toBe('새 프레임워크')
  })
})
