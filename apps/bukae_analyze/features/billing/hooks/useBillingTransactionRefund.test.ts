// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BillingTransactionDetail } from '@/lib/types/domain/billing'
import { useAuthStore } from '@/store/useAuthStore'

const { getBillingTransactionRefundQuote, requestBillingTransactionRefund } = vi.hoisted(() => ({
  getBillingTransactionRefundQuote: vi.fn(),
  requestBillingTransactionRefund: vi.fn(),
}))

vi.mock('@/lib/services/billing', () => ({
  getBillingTransactionRefundQuote,
  requestBillingTransactionRefund,
}))

import {
  billingTransactionRefundQuoteQueryKey,
  useBillingTransactionRefundMutation,
  useBillingTransactionRefundQuote,
} from './useBillingTransactionRefund'

const transaction = {
  paymentTransactionId: '11111111-1111-4111-8111-111111111145',
  productCode: 'TOP_UP_7000',
  status: 'PAID',
  refundStatus: 'NONE',
} as BillingTransactionDetail

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('one-time billing refund hooks', () => {
  beforeEach(() => {
    getBillingTransactionRefundQuote.mockReset()
    requestBillingTransactionRefund.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('keeps the quote disabled without an authenticated user and scopes it by user', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const unauthenticated = renderHook(() => useBillingTransactionRefundQuote(transaction), {
      wrapper: wrapper(queryClient),
    })
    expect(unauthenticated.result.current.fetchStatus).toBe('idle')
    expect(getBillingTransactionRefundQuote).not.toHaveBeenCalled()

    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999996',
      email: 'billing-a@test.com',
      name: 'A',
      profileImageUrl: null,
    })
    getBillingTransactionRefundQuote.mockResolvedValue({ eligible: true, amountKrw: 7_000, reason: null })

    const authenticated = renderHook(() => useBillingTransactionRefundQuote(transaction), {
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(authenticated.result.current.data?.amountKrw).toBe(7_000))
    expect(queryClient.getQueryData(billingTransactionRefundQuoteQueryKey(
      '99999999-9999-4999-8999-999999999996',
      transaction.paymentTransactionId,
    ))).toEqual({ eligible: true, amountKrw: 7_000, reason: null })
  })

  it('submits the transaction refund and invalidates account and billing caches', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999996',
      email: 'billing-a@test.com',
      name: 'A',
      profileImageUrl: null,
    })
    requestBillingTransactionRefund.mockResolvedValue(transaction)
    const setQueryData = vi.spyOn(queryClient, 'setQueryData')
    const mutation = renderHook(() => useBillingTransactionRefundMutation(), {
      wrapper: wrapper(queryClient),
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

    await mutation.result.current.mutateAsync({
      paymentTransactionId: transaction.paymentTransactionId,
      expectedAmountKrw: 7_000,
    })
    expect(requestBillingTransactionRefund).toHaveBeenCalledWith(transaction.paymentTransactionId, 7_000)
    expect(setQueryData).toHaveBeenCalledWith(
      ['billing-transaction', '99999999-9999-4999-8999-999999999996', transaction.paymentTransactionId],
      transaction,
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['credit-summary'] })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ['credit-account'] })
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['billing-transactions', '99999999-9999-4999-8999-999999999996'],
    })
  })

  it('refetches a quote when authoritative detail recovers from processing to paid', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999996',
      email: 'billing-a@test.com',
      name: 'A',
      profileImageUrl: null,
    })
    getBillingTransactionRefundQuote.mockResolvedValue({ eligible: true, amountKrw: 7_000, reason: null })
    const processing = { ...transaction, status: 'REFUND_PENDING', refundStatus: 'PROCESSING' } as BillingTransactionDetail
    const hook = renderHook(
      ({ detail }: { detail: BillingTransactionDetail }) => useBillingTransactionRefundQuote(detail),
      { initialProps: { detail: processing }, wrapper: wrapper(queryClient) },
    )

    expect(hook.result.current.fetchStatus).toBe('idle')
    expect(getBillingTransactionRefundQuote).not.toHaveBeenCalled()

    hook.rerender({ detail: transaction })
    await waitFor(() => expect(hook.result.current.data?.amountKrw).toBe(7_000))
    expect(getBillingTransactionRefundQuote).toHaveBeenCalledWith(transaction.paymentTransactionId)
  })
})
