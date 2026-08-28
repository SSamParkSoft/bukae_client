// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreditAccount } from '@/lib/types/domain'
import { useAuthStore } from '@/store/useAuthStore'

const { getCreditAccount } = vi.hoisted(() => ({ getCreditAccount: vi.fn() }))

vi.mock('@/lib/services/creditAccount', () => ({ getCreditAccount }))

import { useCreditAccount } from './useCreditAccount'

function account(balance: number): CreditAccount {
  return {
    balance,
    planName: 'beta',
    membershipState: 'BETA',
    purchaseEnabled: false,
    topUpEligibility: { eligible: false, reason: 'PURCHASE_DISABLED' },
    currentSubscription: null,
    catalog: {
      policyVersion: 'v1',
      beta: { initialCredits: 3_000 },
      proMonthly: {
        productCode: 'PRO_MONTHLY', priceKrw: 13_800, monthlyCredits: 7_000,
        termMonths: 1, periodCount: 1, refundPerPeriodKrw: 0, creditValidity: 'P3M',
      },
      proSixMonth: {
        productCode: 'PRO_SIX_MONTH', priceKrw: 41_400, monthlyCredits: 7_000,
        termMonths: 6, periodCount: 6, refundPerPeriodKrw: 6_900, creditValidity: 'P3M',
      },
      topUp: { priceKrw: 9_900, credits: 7_000 },
    },
    bucketTotals: {
      beta: { available: balance, reserved: 0, refundHeld: 0 },
      proPlan: { available: 0, reserved: 0, refundHeld: 0 },
      topUp: { available: 0, reserved: 0, refundHeld: 0 },
    },
    nearestExpiry: null,
  }
}

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useCreditAccount', () => {
  beforeEach(() => {
    getCreditAccount.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('does not fetch while unauthenticated', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useCreditAccount(), {
      wrapper: wrapper(queryClient),
    })

    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.viewModel).toBeNull()
    await Promise.resolve()
    expect(getCreditAccount).not.toHaveBeenCalled()
  })

  it('uses a separate cache entry when the authenticated user changes', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    getCreditAccount.mockResolvedValueOnce(account(1_111)).mockResolvedValueOnce(account(2_222))
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999994', email: 'user-a@test.com', name: 'A', profileImageUrl: null,
    })
    const { result } = renderHook(() => useCreditAccount(), {
      wrapper: wrapper(queryClient),
    })

    await waitFor(() => expect(result.current.viewModel?.balanceLabel).toBe('1,111'))

    act(() => useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999993', email: 'user-b@test.com', name: 'B', profileImageUrl: null,
    }))

    expect(result.current.viewModel).toBeNull()
    await waitFor(() => expect(result.current.viewModel?.balanceLabel).toBe('2,222'))
    expect(getCreditAccount).toHaveBeenCalledTimes(2)
    expect(queryClient.getQueryData(['credit-account', '99999999-9999-4999-8999-999999999994'])).toMatchObject({ balance: 1_111 })
    expect(queryClient.getQueryData(['credit-account', '99999999-9999-4999-8999-999999999993'])).toMatchObject({ balance: 2_222 })
  })
})
