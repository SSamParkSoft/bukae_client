import { describe, expect, it, vi } from 'vitest'
import { getAnalysisCreditPreflight } from './getAnalysisCreditPreflight'

describe('getAnalysisCreditPreflight', () => {
  it('compares the balance with a successful server quote', async () => {
    await expect(getAnalysisCreditPreflight({
      getCreditSummary: vi.fn().mockResolvedValue({ balance: 399, planName: 'beta' }),
      getCreditQuote: vi.fn().mockResolvedValue({
        operation: 'ANALYSIS',
        durationSec: null,
        tier: 'THREE_MINUTE',
        requiredCredits: 400,
      }),
    })).resolves.toMatchObject({ canStart: false, shortfallCredits: 1 })
  })

  it('rejects when the quote fails instead of returning an eligibility decision', async () => {
    const quoteError = new Error('quote failed')

    await expect(getAnalysisCreditPreflight({
      getCreditSummary: vi.fn().mockResolvedValue({ balance: 10_000, planName: 'beta' }),
      getCreditQuote: vi.fn().mockRejectedValue(quoteError),
    })).rejects.toBe(quoteError)
  })
})
