import { describe, expect, it } from 'vitest'
import {
  mapBillingCheckoutSession,
  mapBillingCheckoutStatus,
  mapBillingTransactionDetail,
  mapBillingTransactionPage,
} from './billingMapper'

const manualDetailDto = {
  paymentTransactionId: '11111111-1111-4111-8111-111111111111',
  displayReference: 'BKA-11111111',
  productCode: 'PRO_SIX_MONTH' as const,
  status: 'PAID' as const,
  amountKrw: 41_400,
  currency: 'KRW' as const,
  paidAt: '2026-07-15T12:30:00',
  createdAt: '2026-07-15T12:29:00',
  statusChangedAt: '2026-07-15T12:30:00',
  serviceStartAt: '2026-07-15T12:30:00',
  serviceEndAt: '2027-01-15T12:30:00',
  refundedAmountKrw: 0,
  remainingAmountKrw: 41_400,
  refundStatus: 'NONE' as const,
  testPayment: true,
  receiptUrl: null,
}

describe('billingMapper', () => {
  it('maps a Toss checkout session without changing provider fields', () => {
    const mapped = mapBillingCheckoutSession({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      provider: 'TOSS_PAYMENTS',
      flow: 'ONE_TIME_PAYMENT',
      clientKey: 'test_client_key_only',
      customerKey: 'bukae_test_customer_01',
      orderId: 'bukae_test_order_01',
      orderName: 'Bukae 충전',
      amount: 10_000,
      currency: 'KRW',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      expiresAt: '2026-07-23T05:00:00Z',
    })

    expect(mapped).toEqual({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      provider: 'TOSS_PAYMENTS',
      flow: 'ONE_TIME_PAYMENT',
      clientKey: 'test_client_key_only',
      orderId: 'bukae_test_order_01',
      customerKey: 'bukae_test_customer_01',
      orderName: 'Bukae 충전',
      amount: 10_000,
      currency: 'KRW',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      expiresAt: '2026-07-23T05:00:00Z',
    })
  })

  it('maps checkout terminal status', () => {
    expect(mapBillingCheckoutStatus({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      status: 'REVIEW_REQUIRED',
      paymentTransactionId: null,
      subscriptionId: null,
    })).toEqual({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      status: 'REVIEW_REQUIRED',
      paymentTransactionId: null,
      subscriptionId: null,
    })
  })

  it('keeps manual transactions receipt-free and labels their product', () => {
    const mapped = mapBillingTransactionDetail(manualDetailDto)

    expect(mapped.testPayment).toBe(true)
    expect(mapped.receiptUrl).toBeNull()
    expect(mapped.productLabel).toBe('Pro 6개월')
  })

  it('maps page metadata and summary product labels', () => {
    const mapped = mapBillingTransactionPage({
      items: [{
        paymentTransactionId: manualDetailDto.paymentTransactionId,
        productCode: manualDetailDto.productCode,
        status: manualDetailDto.status,
        amountKrw: manualDetailDto.amountKrw,
        currency: manualDetailDto.currency,
        paidAt: manualDetailDto.paidAt,
        createdAt: manualDetailDto.createdAt,
        testPayment: manualDetailDto.testPayment,
      }],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })

    expect(mapped.items[0]?.productLabel).toBe('Pro 6개월')
    expect(mapped.totalElements).toBe(1)
  })
})
