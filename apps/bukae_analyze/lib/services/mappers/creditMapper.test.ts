import { describe, expect, it } from 'vitest'
import { CreditQuoteSchema, CreditSummarySchema } from '@/lib/types/api/credit'
import { mapCreditQuote, mapCreditSummary } from './creditMapper'

describe('creditMapper', () => {
  it('maps the current balance without carrying the legacy plan total', () => {
    const dto = CreditSummarySchema.parse({
      balance: 3_000,
      planName: 'beta',
      membershipState: 'BETA',
      planTotal: 10_000,
    })

    expect(dto).not.toHaveProperty('planTotal')
    expect(mapCreditSummary(dto)).toEqual({
      balance: 3_000,
      planName: 'beta',
      membershipState: 'BETA',
    })
  })

  it('maps a server-authoritative credit quote', () => {
    const dto = CreditQuoteSchema.parse({
      operation: 'ANALYSIS',
      durationSec: 61,
      tier: 'TWO_MINUTE',
      requiredCredits: 350,
    })

    expect(mapCreditQuote(dto)).toEqual({
      operation: 'ANALYSIS',
      durationSec: 61,
      tier: 'TWO_MINUTE',
      requiredCredits: 350,
    })
  })

  it('preserves a null duration for a conservative analysis quote', () => {
    const dto = CreditQuoteSchema.parse({
      operation: 'ANALYSIS',
      durationSec: null,
      tier: 'THREE_MINUTE',
      requiredCredits: 400,
    })

    expect(mapCreditQuote(dto)).toEqual({
      operation: 'ANALYSIS',
      durationSec: null,
      tier: 'THREE_MINUTE',
      requiredCredits: 400,
    })
  })
})
