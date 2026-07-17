// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountWithdrawalCheck } from '@/lib/types/domain/accountWithdrawal'
import { useAuthStore } from '@/store/useAuthStore'

const { AccountWithdrawalConflictError, getWithdrawalCheck, withdrawAccount } = vi.hoisted(() => {
  class MockAccountWithdrawalConflictError extends Error {
    check: AccountWithdrawalCheck

    constructor(check: AccountWithdrawalCheck) {
      super('conflict')
      this.check = check
    }
  }

  return {
    AccountWithdrawalConflictError: MockAccountWithdrawalConflictError,
    getWithdrawalCheck: vi.fn(),
    withdrawAccount: vi.fn(),
  }
})

vi.mock('@/lib/services/accountWithdrawal', () => ({
  AccountWithdrawalConflictError,
  getWithdrawalCheck,
  withdrawAccount,
}))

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

  it('resets stale mutation errors on close and lets a fresh allowed check win on reopen', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999988',
      email: 'withdraw-refresh@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })
    const blocked: AccountWithdrawalCheck = {
      allowed: false,
      code: 'ACCOUNT_WITHDRAWAL_BLOCKED',
      blockers: [{ code: 'PAYMENT_IN_PROGRESS', message: '결제가 진행 중이에요.' }],
    }
    getWithdrawalCheck.mockResolvedValueOnce(blocked).mockResolvedValueOnce(allowed)
    withdrawAccount.mockRejectedValueOnce(new AccountWithdrawalConflictError(blocked))

    const { result, rerender } = renderHook(({ open }) => useAccountWithdrawal(open), {
      initialProps: { open: true },
      wrapper: wrapper(queryClient),
    })

    await waitFor(() => expect(result.current.check).toEqual(blocked))
    await expect(result.current.submit()).rejects.toBeInstanceOf(AccountWithdrawalConflictError)
    await waitFor(() => expect(result.current.submitError).toBeTruthy())
    expect(result.current.latestCheck).toEqual(blocked)

    rerender({ open: false })
    await waitFor(() => expect(result.current.submitError).toBeNull())

    rerender({ open: true })
    await waitFor(() => expect(result.current.latestCheck).toEqual(allowed))
    expect(result.current.submitError).toBeNull()
    expect(getWithdrawalCheck).toHaveBeenCalledTimes(2)
  })

  it('keeps a pending mutation through close and resets after it settles while closed', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999987',
      email: 'withdraw-pending@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })
    getWithdrawalCheck.mockResolvedValue(allowed)
    let rejectDelete!: (error: Error) => void
    const pendingDelete = new Promise<void>((_, reject) => {
      rejectDelete = reject
    })
    withdrawAccount.mockReturnValue(pendingDelete)

    const { result, rerender } = renderHook(({ open }) => useAccountWithdrawal(open), {
      initialProps: { open: true },
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(result.current.check).toEqual(allowed))

    let submitPromise!: Promise<void>
    act(() => {
      submitPromise = result.current.submit()
    })
    await waitFor(() => expect(result.current.isSubmitting).toBe(true))

    rerender({ open: false })
    rerender({ open: true })
    expect(result.current.isSubmitting).toBe(true)

    rejectDelete(new Error('network'))
    await expect(submitPromise).rejects.toThrow('network')
    await waitFor(() => expect(result.current.isSubmitting).toBe(false))
    expect(result.current.submitError).toBeTruthy()

    rerender({ open: false })
    await waitFor(() => expect(result.current.submitError).toBeNull())
  })
})
