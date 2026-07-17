// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountWithdrawalCheck } from '@/lib/types/domain/accountWithdrawal'
import { useAuthStore } from '@/store/useAuthStore'

const { getWithdrawalCheck, withdrawAccount } = vi.hoisted(() => ({
  getWithdrawalCheck: vi.fn(),
  withdrawAccount: vi.fn(),
}))

vi.mock('@/lib/services/accountWithdrawal', () => ({ getWithdrawalCheck, withdrawAccount }))

import { useAccountWithdrawal } from './useAccountWithdrawal'

const allowed: AccountWithdrawalCheck = {
  allowed: true,
  code: 'ACCOUNT_WITHDRAWAL_ALLOWED',
  blockers: [],
}

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useAccountWithdrawal', () => {
  beforeEach(() => {
    getWithdrawalCheck.mockReset()
    withdrawAccount.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('keeps the check disabled until the confirmation dialog opens', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999990',
      email: 'withdraw@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })

    const { result, rerender } = renderHook(({ open }) => useAccountWithdrawal(open), {
      initialProps: { open: false },
      wrapper: wrapper(queryClient),
    })

    expect(result.current.fetchStatus).toBe('idle')
    expect(getWithdrawalCheck).not.toHaveBeenCalled()

    getWithdrawalCheck.mockResolvedValue(allowed)
    rerender({ open: true })
    await waitFor(() => expect(result.current.check).toEqual(allowed))
    expect(queryClient.getQueryData([
      'account-withdrawal-check',
      '99999999-9999-4999-8999-999999999990',
    ])).toEqual(allowed)
  })

  it('submits the delete command once and exposes the 204 result', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999989',
      email: 'withdraw-success@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })
    withdrawAccount.mockResolvedValue(undefined)

    const { result } = renderHook(() => useAccountWithdrawal(true), {
      wrapper: wrapper(queryClient),
    })

    await act(async () => { await result.current.submit() })
    expect(withdrawAccount).toHaveBeenCalledOnce()
    expect(result.current.isSubmitting).toBe(false)
  })
})
