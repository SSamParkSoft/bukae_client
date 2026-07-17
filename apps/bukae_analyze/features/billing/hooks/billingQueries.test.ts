// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BillingTransactionDetail, BillingTransactionPage } from '@/lib/types/domain/billing'
import { useAuthStore } from '@/store/useAuthStore'

const { getBillingTransactions, getBillingTransaction } = vi.hoisted(() => ({
  getBillingTransactions: vi.fn(),
  getBillingTransaction: vi.fn(),
}))

vi.mock('@/lib/services/billing', () => ({ getBillingTransactions, getBillingTransaction }))

import { useBillingTransaction } from './useBillingTransaction'
import { useBillingTransactions } from './useBillingTransactions'

const page: BillingTransactionPage = {
  items: [],
  page: 2,
  size: 20,
  totalElements: 0,
  totalPages: 0,
  hasPrevious: true,
  hasNext: false,
}

const detail = {} as BillingTransactionDetail

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('billing query hooks', () => {
  beforeEach(() => {
    getBillingTransactions.mockReset()
    getBillingTransaction.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('keeps list and detail disabled while unauthenticated', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const list = renderHook(() => useBillingTransactions(), { wrapper: wrapper(queryClient) })
    const detailHook = renderHook(() => useBillingTransaction('11111111-1111-4111-8111-111111111141'), {
      wrapper: wrapper(queryClient),
    })

    expect(list.result.current.fetchStatus).toBe('idle')
    expect(detailHook.result.current.fetchStatus).toBe('idle')
    await Promise.resolve()
    expect(getBillingTransactions).not.toHaveBeenCalled()
    expect(getBillingTransaction).not.toHaveBeenCalled()
  })

  it('includes the authenticated email in list and detail cache keys', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    getBillingTransactions.mockResolvedValue(page)
    getBillingTransaction.mockResolvedValue(detail)
    useAuthStore.getState().setUser({ id: '99999999-9999-4999-8999-999999999996', email: 'billing-a@test.com', name: 'A', profileImageUrl: null })

    const list = renderHook(() => useBillingTransactions(2, 20), { wrapper: wrapper(queryClient) })
    const detailHook = renderHook(() => useBillingTransaction('11111111-1111-4111-8111-111111111141'), {
      wrapper: wrapper(queryClient),
    })

    await waitFor(() => expect(list.result.current.data).toEqual(page))
    await waitFor(() => expect(detailHook.result.current.data).toEqual(detail))
    expect(queryClient.getQueryData(['billing-transactions', '99999999-9999-4999-8999-999999999996', 2, 20])).toEqual(page)
    expect(queryClient.getQueryData([
      'billing-transaction',
      '99999999-9999-4999-8999-999999999996',
      '11111111-1111-4111-8111-111111111141',
    ])).toEqual(detail)

    act(() => useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999995', email: 'billing-b@test.com', name: 'B', profileImageUrl: null,
    }))
    expect(list.result.current.data).toBeUndefined()
    expect(detailHook.result.current.data).toBeUndefined()
  })
})
