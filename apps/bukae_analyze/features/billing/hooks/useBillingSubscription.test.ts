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

  it('only fetches refund quotes for six-month active or cancellation-scheduled subscriptions', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const userId = '99999999-9999-4999-8999-999999999996'
    useAuthStore.getState().setUser({
      id: userId,
      email: 'billing@test.com',
      name: 'Billing',
      profileImageUrl: null,
    })
    getBillingRefundQuote.mockResolvedValue({ eligible: true, amountKrw: 6_900, reason: null })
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
    const monthly: BillingSubscription = { ...activeSixMonth, productCode: 'PRO_MONTHLY' }

    const activeQuote = renderHook(() => useBillingRefundQuote(activeSixMonth), {
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(activeQuote.result.current.data).toEqual({
      eligible: true,
      amountKrw: 6_900,
      reason: null,
    }))
    expect(queryClient.getQueryData(billingRefundQuoteQueryKey(userId, activeSixMonth.subscriptionId))).toEqual({
      eligible: true,
      amountKrw: 6_900,
      reason: null,
    })

    const monthlyQuote = renderHook(() => useBillingRefundQuote(monthly), {
      wrapper: wrapper(queryClient),
    })
    expect(monthlyQuote.result.current.fetchStatus).toBe('idle')
    expect(getBillingRefundQuote).toHaveBeenCalledOnce()
  })
})
