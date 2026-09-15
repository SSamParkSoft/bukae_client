// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/store/useAuthStore'
import type { BillingSubscription } from '@/lib/types/domain/billing'

const { getBillingSubscription, getBillingRefundQuote } = vi.hoisted(() => ({
  getBillingSubscription: vi.fn(),
  getBillingRefundQuote: vi.fn(),
}))
vi.mock('@/lib/services/billing', () => ({ getBillingSubscription, getBillingRefundQuote }))

import { billingSubscriptionQueryKey, useBillingSubscription } from './useBillingSubscription'
import { billingRefundQuoteQueryKey, useBillingRefundQuote } from './useBillingRefundQuote'

const subscription = { subscriptionId: '11111111-1111-4111-8111-111111111111' }

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useBillingSubscription', () => {
  beforeEach(() => {
    getBillingSubscription.mockReset()
    getBillingRefundQuote.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('stays disabled without an authenticated user', async () => {
    const query = renderHook(() => useBillingSubscription(), {
      wrapper: wrapper(new QueryClient({ defaultOptions: { queries: { retry: false } } })),
    })
    expect(query.result.current.fetchStatus).toBe('idle')
    await Promise.resolve()
    expect(getBillingSubscription).not.toHaveBeenCalled()
  })

  it('scopes the subscription cache by authenticated user id', async () => {
    getBillingSubscription.mockResolvedValue(subscription)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999996',
      email: 'billing@test.com',
      name: 'Billing',
      profileImageUrl: null,
    })

    renderHook(() => useBillingSubscription(), { wrapper: wrapper(queryClient) })
    await waitFor(() => expect(queryClient.getQueryData(
      billingSubscriptionQueryKey('99999999-9999-4999-8999-999999999996'),
    )).toEqual(subscription))
  })

  it('fetches refund quotes for monthly and six-month active subscriptions', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const userId = '99999999-9999-4999-8999-999999999996'
    useAuthStore.getState().setUser({
      id: userId,
      email: 'billing@test.com',
      name: 'Billing',
      profileImageUrl: null,
    })
    getBillingRefundQuote
      .mockResolvedValueOnce({ eligible: true, amountKrw: 59_400, reason: null })
      .mockResolvedValueOnce({ eligible: true, amountKrw: 15_900, reason: null })
      .mockResolvedValueOnce({ eligible: true, amountKrw: 15_900, reason: null })
    const activeSixMonth: BillingSubscription = {
      subscriptionId: '22222222-2222-4222-8222-222222222222',
      productCode: 'PRO_SIX_MONTH' as const,
      status: 'ACTIVE' as const,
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
    const monthly: BillingSubscription = { ...activeSixMonth, subscriptionId: '33333333-3333-4333-8333-333333333333', productCode: 'PRO_MONTHLY' }
    const scheduledMonthly: BillingSubscription = { ...monthly, subscriptionId: '44444444-4444-4444-8444-444444444444', status: 'CANCEL_SCHEDULED', cancellationScheduled: true }
    const endedMonthly: BillingSubscription = { ...monthly, subscriptionId: '55555555-5555-4555-8555-555555555555', status: 'ENDED' }

    const activeQuote = renderHook(() => useBillingRefundQuote(activeSixMonth), {
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(activeQuote.result.current.data).toEqual({
      eligible: true,
      amountKrw: 59_400,
      reason: null,
    }))
    expect(queryClient.getQueryData(billingRefundQuoteQueryKey(userId, activeSixMonth.subscriptionId))).toEqual({
      eligible: true,
      amountKrw: 59_400,
      reason: null,
    })

    const monthlyQuote = renderHook(() => useBillingRefundQuote(monthly), {
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(monthlyQuote.result.current.data).toEqual({
      eligible: true,
      amountKrw: 15_900,
      reason: null,
    }))
    const scheduledQuote = renderHook(() => useBillingRefundQuote(scheduledMonthly), {
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(scheduledQuote.result.current.data).toEqual({
      eligible: true,
      amountKrw: 15_900,
      reason: null,
    }))

    const endedQuote = renderHook(() => useBillingRefundQuote(endedMonthly), {
      wrapper: wrapper(queryClient),
    })
    expect(endedQuote.result.current.fetchStatus).toBe('idle')
    expect(getBillingRefundQuote).toHaveBeenCalledTimes(3)
  })
})
