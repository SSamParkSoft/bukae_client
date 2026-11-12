// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BillingTransactionPage } from '@/lib/types/domain/billing'

const { useBillingTransactions } = vi.hoisted(() => ({ useBillingTransactions: vi.fn() }))
vi.mock('@/features/billing/hooks/useBillingTransactions', () => ({ useBillingTransactions }))

import { BillingTransactionList } from './BillingTransactionList'

const page: BillingTransactionPage = {
  items: [{
    paymentTransactionId: '11111111-1111-4111-8111-111111111141',
    productCode: 'PRO_SIX_MONTH',
    productLabel: 'Pro 6개월',
    status: 'PAID',
    amountKrw: 41_400,
    currency: 'KRW',
    paidAt: '2026-07-15T12:30:00',
    createdAt: '2026-07-15T12:29:00',
    testPayment: true,
  }],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
}

const oneTimePage: BillingTransactionPage = {
  ...page,
  items: [
    {
      ...page.items[0],
      paymentTransactionId: '11111111-1111-4111-8111-111111111143',
      productCode: 'PRO_MONTHLY',
      productLabel: 'Pro 월간',
      amountKrw: 9_900,
      testPayment: false,
    },
    {
      ...page.items[0],
      paymentTransactionId: '11111111-1111-4111-8111-111111111144',
      productCode: 'PRO_SIX_MONTH',
      productLabel: 'Pro 6개월',
      amountKrw: 9_900,
      testPayment: false,
    },
  ],
  totalElements: 2,
}

afterEach(() => {
  cleanup()
  useBillingTransactions.mockReset()
})

describe('BillingTransactionList', () => {
  it('renders fixture-specific test payment details and selects a row', () => {
    useBillingTransactions.mockReturnValue({
      data: page,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    const onSelect = vi.fn()

    render(createElement(BillingTransactionList, { onSelect }))

    const row = screen.getByRole('button', { name: /Pro 6개월.*41,400원.*결제 완료/ })
    expect(screen.getByText('테스트 결제내역')).toBeTruthy()
    fireEvent.click(row)
    expect(onSelect).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111141')
  })

  it('renders empty and retry states', () => {
    const refetch = vi.fn()
    useBillingTransactions.mockReturnValue({
      data: { ...page, items: [] },
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch,
    })
    const view = render(createElement(BillingTransactionList, { onSelect: vi.fn() }))
    expect(screen.getByText('아직 결제내역이 없습니다.')).toBeTruthy()

    useBillingTransactions.mockReturnValue({
      data: undefined,
      fetchStatus: 'fetching',
      isPending: false,
      isError: true,
      error: new TypeError('Failed to fetch'),
      refetch,
    })
    view.rerender(createElement(BillingTransactionList, { onSelect: vi.fn() }))
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(refetch).toHaveBeenCalledOnce()
  })

  it('moves through paginated results without leaving the billing pane', () => {
    const pagedResult = { ...page, totalElements: 21, totalPages: 2, hasNext: true }
    useBillingTransactions.mockReturnValue({
      data: pagedResult,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    render(createElement(BillingTransactionList, { onSelect: vi.fn() }))

    fireEvent.click(screen.getByRole('button', { name: '다음 페이지' }))
    expect(useBillingTransactions).toHaveBeenLastCalledWith(1, 20)
  })

  it('renders both one-time payment products with their amounts', () => {
    useBillingTransactions.mockReturnValue({
      data: oneTimePage,
      fetchStatus: 'idle',
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })

    render(createElement(BillingTransactionList, { onSelect: vi.fn() }))

    expect(screen.getByRole('button', { name: /Pro 월간.*9,900원.*결제 완료/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Pro 6개월.*9,900원.*결제 완료/ })).toBeTruthy()
  })
  it('retains existing payments when refreshing fails', () => {
    const refetch = vi.fn()
    useBillingTransactions.mockReturnValue({ data: page, fetchStatus: 'idle', isPending: false, isError: true, error: new TypeError('Failed to fetch'), refetch })
    render(createElement(BillingTransactionList, { onSelect: vi.fn() }))
    expect(screen.getByRole('button', { name: /Pro 6개월.*41,400원.*결제 완료/ })).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('최신 상태를 확인하지 못했어요.')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(refetch).toHaveBeenCalledOnce()
  })

})
