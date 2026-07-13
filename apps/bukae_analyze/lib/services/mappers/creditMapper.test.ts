import { describe, expect, it } from 'vitest'
import { CreditSummarySchema } from '@/lib/types/api/credit'
import { mapCreditSummary } from './creditMapper'

describe('creditMapper', () => {
  it('maps the current balance without carrying the legacy plan total', () => {
    const dto = CreditSummarySchema.parse({
      balance: 3_000,
      planName: 'beta',
      planTotal: 10_000,
    })

    expect(dto).not.toHaveProperty('planTotal')
    expect(mapCreditSummary(dto)).toEqual({
      balance: 3_000,
      planName: 'beta',
    })
  })
})
