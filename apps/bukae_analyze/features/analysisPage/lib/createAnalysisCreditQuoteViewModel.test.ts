import { describe, expect, it } from 'vitest'
import { createAnalysisCreditQuoteViewModel } from './createAnalysisCreditQuoteViewModel'

describe('createAnalysisCreditQuoteViewModel', () => {
  it('allows analysis only when the balance covers the server quote', () => {
    const quote = {
      operation: 'ANALYSIS' as const,
      durationSec: 61,
      tier: 'TWO_MINUTE' as const,
      requiredCredits: 350,
    }

    expect(createAnalysisCreditQuoteViewModel({ balance: 350, quote })).toEqual({
      canStart: true,
      requiredCreditsLabel: '350',
      shortfallCredits: 0,
    })
    expect(createAnalysisCreditQuoteViewModel({ balance: 349, quote })).toEqual({
      canStart: false,
      requiredCreditsLabel: '350',
      shortfallCredits: 1,
    })
  })
})
