import { describe, expect, it } from 'vitest'
import {
  mapBillingCheckoutSession,
  mapBillingCheckoutStatus,
  mapBillingTransactionDetail,
  mapBillingTransactionPage,
  mapBillingSubscription,
  mapBillingRefundQuote,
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
  it('maps a refund quote without deriving eligibility on the client', () => {
    expect(mapBillingRefundQuote({ eligible: false, amountKrw: 0, reason: '이미 환불됨' })).toEqual({
      eligible: false,
      amountKrw: 0,
      reason: '이미 환불됨',
    })
  })

  it('maps the subscription management snapshot without losing null payment methods', () => {
    expect(mapBillingSubscription({
      subscriptionId: '11111111-1111-4111-8111-111111111111',
      productCode: 'PRO_SIX_MONTH',
      status: 'CANCEL_SCHEDULED',
      membershipState: 'PRO',
      serviceEndAt: '2026-08-14T12:30:00',
      nextBillingAt: null,
      cancellationScheduled: true,
      cancellationRequestedAt: '2026-07-23T12:30:00',
      cancellationEffectiveAt: '2026-08-14T12:30:00',
      paymentMethod: null,
      refund: { amountKrw: 0, status: 'NONE', reviewReason: null },
      reRegistrationRequired: false,
    })).toMatchObject({
      status: 'CANCEL_SCHEDULED',
      paymentMethod: null,
      refund: { status: 'NONE' },
    })
  })

  it('maps a Toss checkout session without changing provider fields', () => {
    const mapped = mapBillingCheckoutSession({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      provider: 'TOSS',
      flow: 'ONE_TIME_PAYMENT',
      clientKey: 'test_client_key_only',
      customerKey: 'bukae_test_customer_01',
      orderId: 'bukae_test_order_01',
      orderName: 'Bukae 충전',
      amount: 9_900,
      currency: 'KRW',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      expiresAt: '2026-07-23T05:00:00Z',
    })

    expect(mapped).toEqual({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      provider: 'TOSS',
      flow: 'ONE_TIME_PAYMENT',
      clientKey: 'test_client_key_only',
      orderId: 'bukae_test_order_01',
      customerKey: 'bukae_test_customer_01',
      orderName: 'Bukae 충전',
      amount: 9_900,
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

  it('labels the service pass transaction product', () => {
    const mapped = mapBillingTransactionPage({
      items: [{
        paymentTransactionId: manualDetailDto.paymentTransactionId,
        productCode: 'SERVICE_PASS_7000',
        status: manualDetailDto.status,
        amountKrw: 9_900,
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

    expect(mapped.items[0]?.productLabel).toBe('서비스 이용권 23회')
  })

  it('maps both one-time transaction codes and preserves refund fields', () => {
    const topUp = mapBillingTransactionDetail({
      ...manualDetailDto,
      productCode: 'TOP_UP_7000',
      amountKrw: 9_900,
      serviceStartAt: null,
      serviceEndAt: null,
      refundedAmountKrw: 9_900,
      remainingAmountKrw: 0,
      refundStatus: 'COMPLETED',
    })
    const servicePass = mapBillingTransactionDetail({
      ...manualDetailDto,
      productCode: 'SERVICE_PASS_7000',
      amountKrw: 9_900,
      serviceStartAt: null,
      serviceEndAt: null,
      refundedAmountKrw: 0,
      remainingAmountKrw: 9_900,
      refundStatus: 'PROCESSING',
    })

    expect(topUp).toMatchObject({
      productLabel: '크레딧 충전',
      refundedAmountKrw: 9_900,
      remainingAmountKrw: 0,
      refundStatus: 'COMPLETED',
      serviceStartAt: null,
      serviceEndAt: null,
    })
    expect(servicePass).toMatchObject({
      productLabel: '서비스 이용권 23회',
      refundedAmountKrw: 0,
      remainingAmountKrw: 9_900,
      refundStatus: 'PROCESSING',
      serviceStartAt: null,
      serviceEndAt: null,
    })
  })
})
