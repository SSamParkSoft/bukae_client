import { describe, expect, it } from 'vitest'
import {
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
