import { describe, expect, it } from 'vitest'
import type { BillingTransactionDetail, BillingTransactionSummary } from '@/lib/types/domain/billing'
import { createBillingDetailViewModel, createBillingSummaryViewModel } from './createBillingViewModel'

const summary: BillingTransactionSummary = {
  paymentTransactionId: '11111111-1111-4111-8111-111111111141',
  productCode: 'PRO_SIX_MONTH',
  productLabel: 'Pro 6개월',
  status: 'PAID',
  amountKrw: 41_400,
  currency: 'KRW',
  paidAt: '2026-07-15T12:30:00',
  createdAt: '2026-07-15T12:29:00',
  testPayment: true,
}

const detail: BillingTransactionDetail = {
  ...summary,
  displayReference: 'BKA-11111111',
  statusChangedAt: '2026-07-15T12:30:00',
  serviceStartAt: '2026-07-15T12:30:00',
  serviceEndAt: '2027-01-15T12:30:00',
  refundedAmountKrw: 0,
  remainingAmountKrw: 41_400,
  refundStatus: 'NONE',
  receiptUrl: null,
}

describe('createBillingViewModel', () => {
  it('formats manual test payments and blocks legal receipt links', () => {
    expect(createBillingSummaryViewModel(summary)).toMatchObject({
      productLabel: 'Pro 6개월',
      amountLabel: '41,400원',
      statusLabel: '결제 완료',
      testLabel: '테스트 결제내역',
    })

    expect(createBillingDetailViewModel(detail)).toMatchObject({
      canOpenReceipt: false,
      receiptNotice: '법적 영수증이 아닙니다',
      refundStatusLabel: null,
    })
  })

  it('allows only an HTTPS PG receipt and exposes read-only refund status', () => {
    const viewModel = createBillingDetailViewModel({
      ...detail,
      paymentTransactionId: '11111111-1111-4111-8111-111111111142',
      productCode: 'PRO_MONTHLY',
      productLabel: 'Pro 월간',
      amountKrw: 13_800,
      testPayment: false,
      receiptUrl: 'https://receipt.example.test/pg-transaction',
      refundStatus: 'PROCESSING',
      refundedAmountKrw: 0,
      remainingAmountKrw: 13_800,
    })

    expect(viewModel).toMatchObject({
      amountLabel: '13,800원',
      canOpenReceipt: true,
      receiptNotice: null,
      refundStatusLabel: '환불 처리 중',
      receiptUrl: 'https://receipt.example.test/pg-transaction',
    })
  })

  it('renders invalid and missing dates as a safe placeholder', () => {
    expect(createBillingSummaryViewModel({
      ...summary,
      paidAt: null,
      createdAt: 'invalid-date',
    })).toMatchObject({ paidAtLabel: '-', createdAtLabel: '-' })
  })

  it('does not render an empty service period as two placeholders', () => {
    expect(createBillingDetailViewModel({
      ...detail,
      productCode: 'TOP_UP_7000',
      productLabel: '크레딧 충전',
      serviceStartAt: null,
      serviceEndAt: null,
      refundStatus: 'COMPLETED',
      refundedAmountKrw: 9_900,
      remainingAmountKrw: 0,
    })).toMatchObject({
      servicePeriodLabel: '-',
      refundedAmountLabel: '9,900원',
      remainingAmountLabel: '0원',
      refundStatusLabel: '환불 완료',
    })
  })
})
