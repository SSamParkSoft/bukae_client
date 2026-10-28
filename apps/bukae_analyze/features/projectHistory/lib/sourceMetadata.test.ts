import { describe, expect, it } from 'vitest'
import { formatSourceCollectionTime, formatSourceMetric } from './sourceMetadata'

describe('source metadata presentation', () => {
  it.each([[0, '0'], [1892, '1,892'], [3284000, '328.4만'], [10000, '1만'], [99999, '9.9만'], [123400000, '1.2억']] as const)('formats %i as %s without rounding up', (value, expected) => {
    expect(formatSourceMetric(value)).toBe(expected)
  })
  it('uses collection time in KST and hides absent or invalid timestamps', () => {
    expect(formatSourceCollectionTime('2026-10-27T05:30:00Z')).toBe('10.27 14:30 수집 (KST)')
    expect(formatSourceCollectionTime(null)).toBeNull()
    expect(formatSourceCollectionTime('invalid')).toBeNull()
  })
})
