import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getBillingTransaction, getBillingTransactions, purchaseSubscription } from './billing'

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

  it('serializes a billing transaction page request', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      items: [],
      page: 1,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      hasPrevious: true,
      hasNext: false,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    await getBillingTransactions({ page: 1, size: 20 })

    expect(apiFetch).toHaveBeenCalledWith(
      '/api/v1/user/billing/transactions?page=1&size=20',
    )
  })

  it('fetches and maps a billing transaction detail', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      paymentTransactionId: '11111111-1111-4111-8111-111111111111',
      displayReference: 'BKA-11111111',
      productCode: 'PRO_SIX_MONTH',
      status: 'PAID',
      amountKrw: 41_400,
      currency: 'KRW',
      paidAt: '2026-07-15T12:30:00',
      createdAt: '2026-07-15T12:29:00',
      statusChangedAt: '2026-07-15T12:30:00',
      serviceStartAt: '2026-07-15T12:30:00',
      serviceEndAt: '2027-01-15T12:30:00',
      refundedAmountKrw: 0,
      remainingAmountKrw: 41_400,
      refundStatus: 'NONE',
      testPayment: true,
      receiptUrl: null,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const result = await getBillingTransaction('11111111-1111-4111-8111-111111111111')

    expect(apiFetch).toHaveBeenCalledWith(
      '/api/v1/user/billing/transactions/11111111-1111-4111-8111-111111111111',
    )
    expect(result.productLabel).toBe('Pro 6개월')
    expect(result.receiptUrl).toBeNull()
  })
})
