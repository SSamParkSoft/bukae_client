import { beforeEach, describe, expect, it, vi } from 'vitest'
import { purchaseSubscription } from './billing'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('./apiClient', () => ({ apiFetch }))

describe('billing service', () => {
  beforeEach(() => {
    apiFetch.mockReset()
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      paymentTransactionId: '11111111-1111-4111-8111-111111111111',
      subscriptionId: '22222222-2222-4222-8222-222222222222',
      productCode: 'PRO_SIX_MONTH',
      status: 'PAID',
      amountKrw: 41_400,
      grantedCredits: 7_000,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  })

  it('sends only the product code and a client idempotency key', async () => {
    const result = await purchaseSubscription('PRO_SIX_MONTH')
    const [, options] = apiFetch.mock.calls[0]
    const headers = new Headers(options.headers)

    expect(headers.get('Idempotency-Key')).toBeTruthy()
    expect(JSON.parse(options.body)).toEqual({ productCode: 'PRO_SIX_MONTH' })
    expect(result.status).toBe('PAID')
    expect(result.grantedCredits).toBe(7_000)
  })
})
