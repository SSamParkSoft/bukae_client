// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BillingTransactionDetail } from '@/lib/types/domain/billing'

const {
  useBillingTransaction,
  useBillingTransactionRefundQuote,
  useBillingTransactionRefundMutation,
} = vi.hoisted(() => ({
  useBillingTransaction: vi.fn(),
  useBillingTransactionRefundQuote: vi.fn(),
  useBillingTransactionRefundMutation: vi.fn(),
}))
vi.mock('@/features/billing/hooks/useBillingTransaction', () => ({ useBillingTransaction }))
vi.mock('@/features/billing/hooks/useBillingTransactionRefund', () => ({
  useBillingTransactionRefundQuote,
  useBillingTransactionRefundMutation,
}))

import { BillingTransactionDetail as BillingTransactionDetailView } from './BillingTransactionDetail'

const manualDetail: BillingTransactionDetail = {
  paymentTransactionId: '11111111-1111-4111-8111-111111111141',
  productCode: 'PRO_SIX_MONTH',
  productLabel: 'Pro 6개월',
  status: 'PAID',
  amountKrw: 41_400,
  currency: 'KRW',
  paidAt: '2026-07-15T12:30:00',
  createdAt: '2026-07-15T12:29:00',
  testPayment: true,
  displayReference: 'BKA-11111111',
  statusChangedAt: '2026-07-15T12:30:00',
  serviceStartAt: '2026-07-15T12:30:00',
  serviceEndAt: '2027-01-15T12:30:00',
  refundedAmountKrw: 0,
  remainingAmountKrw: 41_400,
  refundStatus: 'NONE',
  receiptUrl: null,
}

const pgDetail: BillingTransactionDetail = {
  ...manualDetail,
  paymentTransactionId: '11111111-1111-4111-8111-111111111142',
  productCode: 'PRO_MONTHLY',
  productLabel: 'Pro 월간',
  amountKrw: 13_800,
  remainingAmountKrw: 13_800,
  testPayment: false,
  receiptUrl: 'https://receipt.example.test/pg-transaction',
  serviceEndAt: '2026-08-15T12:30:00',
}

const servicePassDetail: BillingTransactionDetail = {
  ...manualDetail,
  paymentTransactionId: '11111111-1111-4111-8111-111111111144',
  productCode: 'SERVICE_PASS_7000',
  productLabel: '서비스 이용권 23회',
  amountKrw: 9_900,
  serviceStartAt: null,
  serviceEndAt: null,
  refundedAmountKrw: 0,
  remainingAmountKrw: 9_900,
  refundStatus: 'PROCESSING',
}

afterEach(() => {
  cleanup()
  useBillingTransaction.mockReset()
  useBillingTransactionRefundQuote.mockReset()
  useBillingTransactionRefundMutation.mockReset()
})

describe('BillingTransactionDetail', () => {
  beforeEach(() => {
    useBillingTransactionRefundQuote.mockReturnValue({ data: undefined, isPending: false, isError: false })
    useBillingTransactionRefundMutation.mockReturnValue({ data: undefined, isPending: false, isError: false, mutateAsync: vi.fn() })
  })

  it('keeps manual payments outside the legal receipt flow', () => {
    useBillingTransaction.mockReturnValue({
      data: manualDetail,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    render(createElement(BillingTransactionDetailView, {
      paymentTransactionId: manualDetail.paymentTransactionId,
      onBack: vi.fn(),
    }))

    expect(screen.getByText('결제일')).toBeTruthy()
    expect(screen.getByText('생성일')).toBeTruthy()
    expect(screen.getByText('법적 영수증이 아닙니다')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'PG 영수증 보기' })).toBeNull()
    expect(screen.queryByRole('button', { name: '영수증 링크 복사' })).toBeNull()
  })

  it('opens and copies a PG receipt link, showing copy failure state', async () => {
    useBillingTransaction.mockReturnValue({
      data: pgDetail,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    })
    render(createElement(BillingTransactionDetailView, {
      paymentTransactionId: pgDetail.paymentTransactionId,
      onBack: vi.fn(),
    }))

    expect(screen.getByRole('link', { name: 'PG 영수증 보기' })).toMatchObject({
      href: pgDetail.receiptUrl,
      target: '_blank',
    })
    expect(screen.getByRole('link', { name: 'PG 영수증 보기' }).getAttribute('rel')).toBe('noopener noreferrer')
    fireEvent.click(screen.getByRole('button', { name: '영수증 링크 복사' }))
    expect(await screen.findByText('링크를 복사하지 못했습니다')).toBeTruthy()
  })

  it('renders one-time service pass refund state without an empty service period', () => {
    useBillingTransaction.mockReturnValue({
      data: servicePassDetail,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    render(createElement(BillingTransactionDetailView, {
      paymentTransactionId: servicePassDetail.paymentTransactionId,
      onBack: vi.fn(),
    }))

    expect(screen.getByRole('heading', { name: '서비스 이용권 23회' })).toBeTruthy()
    expect(screen.getByText('서비스 기간').nextElementSibling?.textContent).toBe('-')
    expect(screen.getByText('환불 금액').nextElementSibling?.textContent).toBe('0원')
    expect(screen.getByText('남은 금액').nextElementSibling?.textContent).toBe('9,900원')
    expect(screen.getByText('환불 상태: 환불 처리 중')).toBeTruthy()
  })

  it('shows the server quote and confirms a one-time refund with the exact amount', async () => {
    const topUpDetail: BillingTransactionDetail = {
      ...servicePassDetail,
      paymentTransactionId: '11111111-1111-4111-8111-111111111145',
      productCode: 'TOP_UP_7000',
      productLabel: '크레딧 충전',
      amountKrw: 7_000,
      remainingAmountKrw: 7_000,
      refundStatus: 'NONE',
      status: 'PAID',
    }
    const mutateAsync = vi.fn().mockResolvedValue({ ...topUpDetail, status: 'REFUND_PENDING', refundStatus: 'PROCESSING' })
    useBillingTransaction.mockReturnValue({
      data: topUpDetail,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    useBillingTransactionRefundQuote.mockReturnValue({
      data: { eligible: true, amountKrw: 7_000, reason: null },
      isPending: false,
      isError: false,
    })
    useBillingTransactionRefundMutation.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
      mutateAsync,
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(createElement(BillingTransactionDetailView, {
      paymentTransactionId: topUpDetail.paymentTransactionId,
      onBack: vi.fn(),
    }))

    expect(screen.getByText('환불 가능 금액 7,000원 · 지급된 7,000 크레딧 회수')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '7,000원 전액 환불 요청' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({
      paymentTransactionId: topUpDetail.paymentTransactionId,
      expectedAmountKrw: 7_000,
    }))
  })

  it('lets an authoritative compensated detail recover from a stale processing mutation result', () => {
    const recoveredDetail: BillingTransactionDetail = {
      ...servicePassDetail,
      productCode: 'TOP_UP_7000',
      productLabel: '크레딧 충전',
      amountKrw: 7_000,
      remainingAmountKrw: 7_000,
      refundStatus: 'NONE',
      status: 'PAID',
    }
    useBillingTransaction.mockReturnValue({
      data: recoveredDetail,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    useBillingTransactionRefundQuote.mockReturnValue({
      data: { eligible: true, amountKrw: 7_000, reason: null },
      isPending: false,
      isError: false,
    })
    useBillingTransactionRefundMutation.mockReturnValue({
      data: { ...recoveredDetail, status: 'REFUND_PENDING', refundStatus: 'PROCESSING' },
      isPending: false,
      isError: false,
      mutateAsync: vi.fn(),
    })

    render(createElement(BillingTransactionDetailView, {
      paymentTransactionId: recoveredDetail.paymentTransactionId,
      onBack: vi.fn(),
    }))

    expect(screen.getByRole('button', { name: '7,000원 전액 환불 요청' })).toBeTruthy()
    expect(screen.queryByText('환불 처리 중입니다. 처리 결과를 확인하는 동안 자동으로 상태를 갱신합니다.')).toBeNull()
  })
})
