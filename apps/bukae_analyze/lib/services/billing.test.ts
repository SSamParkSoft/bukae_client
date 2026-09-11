import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  confirmBillingAuthorization,
  confirmBillingPayment,
  createBillingCheckoutSession,
  getBillingCheckoutSession,
  getBillingSubscription,
  cancelBillingSubscription,
  resumeBillingSubscription,
  requestBillingRefund,
  getBillingRefundStatus,
  getBillingRefundQuote,
  getBillingTransactionRefundQuote,
  requestBillingTransactionRefund,
  removeBillingPaymentMethod,
  getBillingTransaction,
  getBillingTransactions,
  purchaseSubscription,
} from './billing'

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

  it('creates a Toss checkout session with an idempotency key', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      provider: 'TOSS',
      flow: 'BILLING_AUTH',
      clientKey: 'test_client_key_only',
      customerKey: 'bukae_test_customer_01',
      orderId: null,
      orderName: 'Bukae Pro 월간',
      amount: 13_800,
      currency: 'KRW',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      expiresAt: '2026-07-23T05:00:00Z',
    }), { status: 200 }))

    const result = await createBillingCheckoutSession('PRO_MONTHLY')
    const [url, options] = apiFetch.mock.calls[0]
    const headers = new Headers(options.headers)

    expect(url).toBe('/api/v1/user/billing/checkout-sessions')
    expect(headers.get('Idempotency-Key')).toBeTruthy()
    expect(JSON.parse(options.body)).toEqual({ productCode: 'PRO_MONTHLY' })
    expect(result.flow).toBe('BILLING_AUTH')
  })

  it('creates a service pass checkout with its product code', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      provider: 'TOSS',
      flow: 'ONE_TIME_PAYMENT',
      clientKey: 'test_client_key_only',
      customerKey: 'bukae_test_customer_01',
      orderId: 'bukae_service_pass_order',
      orderName: 'Bukae 서비스 이용권 23회',
      amount: 9_900,
      currency: 'KRW',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      expiresAt: '2026-07-23T05:00:00Z',
    }), { status: 200 }))

    const result = await createBillingCheckoutSession('SERVICE_PASS_7000')

    expect(JSON.parse(apiFetch.mock.calls[0]?.[1].body)).toEqual({ productCode: 'SERVICE_PASS_7000' })
    expect(result.flow).toBe('ONE_TIME_PAYMENT')
  })

  it('confirms billing auth and one-time payment using callback values', async () => {
      apiFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({
        checkoutSessionId: '11111111-1111-4111-8111-111111111111',
        status: 'PAID',
        paymentTransactionId: '33333333-3333-4333-8333-333333333333',
        subscriptionId: '44444444-4444-4444-8444-444444444444',
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        checkoutSessionId: '22222222-2222-4222-8222-222222222222',
        status: 'PAID',
        paymentTransactionId: null,
        subscriptionId: null,
      }), { status: 200 }))

    await confirmBillingAuthorization({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      authKey: 'test_auth_key',
      customerKey: 'bukae_test_customer_01',
    })
    await confirmBillingPayment({
      checkoutSessionId: '22222222-2222-4222-8222-222222222222',
      paymentKey: 'test_payment_key',
      orderId: 'bukae_test_order_02',
      amount: 9_900,
    })

    expect(apiFetch.mock.calls[0]).toMatchObject([
      '/api/v1/user/billing/toss/billing-authorizations/confirm',
      { method: 'POST', body: JSON.stringify({
        checkoutSessionId: '11111111-1111-4111-8111-111111111111',
        authKey: 'test_auth_key',
        customerKey: 'bukae_test_customer_01',
      }) },
    ])
    expect(apiFetch.mock.calls[1]).toMatchObject([
      '/api/v1/user/billing/toss/payments/confirm',
      { method: 'POST', body: JSON.stringify({
        checkoutSessionId: '22222222-2222-4222-8222-222222222222',
        paymentKey: 'test_payment_key',
        orderId: 'bukae_test_order_02',
        amount: 9_900,
      }) },
    ])
  })

  it('fetches checkout status by session id', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      status: 'REVIEW_REQUIRED',
      paymentTransactionId: null,
      subscriptionId: null,
    }), { status: 200 }))

    await expect(getBillingCheckoutSession('11111111-1111-4111-8111-111111111111'))
      .resolves.toEqual({
        checkoutSessionId: '11111111-1111-4111-8111-111111111111',
        status: 'REVIEW_REQUIRED',
        paymentTransactionId: null,
        subscriptionId: null,
      })
    expect(apiFetch).toHaveBeenCalledWith(
      '/api/v1/user/billing/checkout-sessions/11111111-1111-4111-8111-111111111111',
    )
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

  it('treats a 204 current-subscription response as an empty subscription without reading JSON', async () => {
    const response = new Response(null, { status: 204 })
    const json = vi.spyOn(response, 'json')
    apiFetch.mockResolvedValueOnce(response)

    await expect(getBillingSubscription()).resolves.toBeNull()
    expect(json).not.toHaveBeenCalled()
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/user/billing/subscription')
  })

  it('uses the management endpoints and maps the subscription snapshot', async () => {
    const snapshot = {
      subscriptionId: '22222222-2222-4222-8222-222222222222',
      productCode: 'PRO_MONTHLY',
      status: 'ACTIVE',
      membershipState: 'PRO',
      serviceEndAt: '2026-08-14T12:30:00',
      nextBillingAt: '2026-08-14T12:30:00',
      cancellationScheduled: false,
      cancellationRequestedAt: null,
      cancellationEffectiveAt: null,
      paymentMethod: null,
      refund: { amountKrw: 0, status: 'NONE', reviewReason: null },
      reRegistrationRequired: false,
    }
    apiFetch.mockImplementation(() => new Response(JSON.stringify(snapshot), { status: 200 }))

    await cancelBillingSubscription(snapshot.subscriptionId)
    await resumeBillingSubscription(snapshot.subscriptionId)
    await requestBillingRefund(snapshot.subscriptionId, 6_900)
    await getBillingRefundStatus(snapshot.subscriptionId)

    expect(apiFetch.mock.calls.slice(0, 4)).toEqual([
      ['/api/v1/user/billing/subscriptions/22222222-2222-4222-8222-222222222222/cancel', { method: 'POST' }],
      ['/api/v1/user/billing/subscriptions/22222222-2222-4222-8222-222222222222/resume', { method: 'POST' }],
      ['/api/v1/user/billing/subscriptions/22222222-2222-4222-8222-222222222222/refund', {
        method: 'POST',
        body: JSON.stringify({ expectedAmountKrw: 6_900 }),
      }],
      ['/api/v1/user/billing/subscriptions/22222222-2222-4222-8222-222222222222/refund'],
    ])
  })

  it('removes a payment method with the backend response contract', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      paymentMethodId: '33333333-3333-4333-8333-333333333333',
      status: 'DELETED',
      reRegistrationRequired: true,
      reviewReason: null,
    }), { status: 200 }))

    await expect(removeBillingPaymentMethod('33333333-3333-4333-8333-333333333333')).resolves.toEqual({
      paymentMethodId: '33333333-3333-4333-8333-333333333333',
      status: 'DELETED',
      reRegistrationRequired: true,
      reviewReason: null,
    })
    expect(apiFetch).toHaveBeenCalledWith(
      '/api/v1/user/billing/payment-methods/33333333-3333-4333-8333-333333333333',
      { method: 'DELETE' },
    )
  })

  it('fetches the server-authoritative refund quote', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      eligible: true,
      amountKrw: 6_900,
      reason: null,
    }), { status: 200 }))

    await expect(getBillingRefundQuote('22222222-2222-4222-8222-222222222222')).resolves.toEqual({
      eligible: true,
      amountKrw: 6_900,
      reason: null,
    })
    expect(apiFetch).toHaveBeenCalledWith(
      '/api/v1/user/billing/subscriptions/22222222-2222-4222-8222-222222222222/refund-quote',
    )
  })

  it('fetches a one-time transaction quote and submits only the expected amount', async () => {
    apiFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({
        eligible: true,
        amountKrw: 7_000,
        reason: null,
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        paymentTransactionId: '11111111-1111-4111-8111-111111111111',
        displayReference: 'BKA-11111111',
        productCode: 'TOP_UP_7000',
        status: 'REFUND_PENDING',
        amountKrw: 7_000,
        currency: 'KRW',
        paidAt: '2026-07-15T12:30:00',
        createdAt: '2026-07-15T12:29:00',
        statusChangedAt: '2026-07-15T12:30:00',
        serviceStartAt: null,
        serviceEndAt: null,
        refundedAmountKrw: 0,
        remainingAmountKrw: 7_000,
        refundStatus: 'PROCESSING',
        testPayment: true,
        receiptUrl: null,
      }), { status: 200 }))

    await expect(getBillingTransactionRefundQuote('11111111-1111-4111-8111-111111111111'))
      .resolves.toEqual({ eligible: true, amountKrw: 7_000, reason: null })
    await expect(requestBillingTransactionRefund('11111111-1111-4111-8111-111111111111', 7_000))
      .resolves.toMatchObject({ productCode: 'TOP_UP_7000', refundStatus: 'PROCESSING' })
    expect(apiFetch.mock.calls[0]?.[0]).toBe(
      '/api/v1/user/billing/transactions/11111111-1111-4111-8111-111111111111/refund-quote',
    )
    expect(apiFetch.mock.calls[1]).toEqual([
      '/api/v1/user/billing/transactions/11111111-1111-4111-8111-111111111111/refund',
      { method: 'POST', body: JSON.stringify({ expectedAmountKrw: 7_000 }) },
    ])
  })
})
