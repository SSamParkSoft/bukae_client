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

const cleanupMocks = vi.hoisted(() => ({
  clearServerAccessToken: vi.fn(),
  clearAnalyzeWorkflowStorage: vi.fn(),
  cleanupWithdrawnFeedback: vi.fn(),
  router: {
    replace: vi.fn(),
    refresh: vi.fn(),
  },
}))

vi.mock('@/lib/services/accountWithdrawal', () => ({
  AccountWithdrawalConflictError,
  getWithdrawalCheck,
  withdrawAccount,
}))
vi.mock('@/lib/services/authSession', () => ({
  clearServerAccessToken: cleanupMocks.clearServerAccessToken,
}))
vi.mock('@/lib/storage/analyzeWorkflowStorage', () => ({
  clearAnalyzeWorkflowStorage: cleanupMocks.clearAnalyzeWorkflowStorage,
}))
vi.mock('@/lib/storage/feedbackOutbox', () => ({
  cleanupWithdrawnFeedback: cleanupMocks.cleanupWithdrawnFeedback,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => cleanupMocks.router,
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
    cleanupMocks.clearServerAccessToken.mockReset().mockResolvedValue(undefined)
    cleanupMocks.clearAnalyzeWorkflowStorage.mockReset()
    cleanupMocks.cleanupWithdrawnFeedback.mockReset().mockResolvedValue(undefined)
    cleanupMocks.router.replace.mockReset()
    cleanupMocks.router.refresh.mockReset()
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
    getWithdrawalCheck.mockResolvedValue(allowed)
    withdrawAccount.mockResolvedValue(undefined)

    const { result } = renderHook(() => useAccountWithdrawal(true), {
      wrapper: wrapper(queryClient),
    })

    await act(async () => { await result.current.submit() })
    expect(withdrawAccount).toHaveBeenCalledOnce()
    expect(withdrawAccount.mock.lastCall?.[0]).toBe('99999999-9999-4999-8999-999999999989')
    expect(cleanupMocks.cleanupWithdrawnFeedback).toHaveBeenLastCalledWith('99999999-9999-4999-8999-999999999989')
    expect(result.current.isSubmitting).toBe(true)
  })

  it('blocks a dialog confirmed under another account', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999982',
      email: null,
      name: 'New account',
      profileImageUrl: null,
    })
    const { result } = renderHook(
      () => useAccountWithdrawal(true, '99999999-9999-4999-8999-999999999981'),
      { wrapper: wrapper(queryClient) },
    )

    expect(result.current.canSubmit).toBe(false)
    await expect(result.current.submit()).rejects.toThrow('탈퇴할 계정이 변경되었습니다.')
    expect(getWithdrawalCheck).not.toHaveBeenCalled()
    expect(withdrawAccount).not.toHaveBeenCalled()
    expect(cleanupMocks.cleanupWithdrawnFeedback).not.toHaveBeenCalled()
  })

  it('purges the confirmed owner after a late 204 and releases the dialog for the new account', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const firstOwner = { id: '99999999-9999-4999-8999-999999999981', name: 'First', email: null, profileImageUrl: null }
    const nextOwner = { id: '99999999-9999-4999-8999-999999999982', name: 'Next', email: null, profileImageUrl: null }
    useAuthStore.getState().setUser(firstOwner)
    getWithdrawalCheck.mockResolvedValue(allowed)
    let finishFirst!: () => void
    const lateResponse = new Promise<void>((resolve) => { finishFirst = resolve })
    withdrawAccount.mockReturnValueOnce(lateResponse).mockResolvedValueOnce(undefined)

    const { result, rerender } = renderHook(
      ({ open, owner }) => useAccountWithdrawal(open, owner),
      { initialProps: { open: true, owner: firstOwner.id }, wrapper: wrapper(queryClient) },
    )
    let first!: Promise<void>
    act(() => { first = result.current.submit() })
    await waitFor(() => expect(withdrawAccount.mock.lastCall?.[0]).toBe(firstOwner.id))
    act(() => useAuthStore.getState().setUser(nextOwner))
    await act(async () => { finishFirst(); await first })

    expect(cleanupMocks.cleanupWithdrawnFeedback).toHaveBeenCalledExactlyOnceWith(firstOwner.id)
    expect(cleanupMocks.clearServerAccessToken).not.toHaveBeenCalled()
    expect(useAuthStore.getState().user).toEqual(nextOwner)
    expect(result.current.isSubmitting).toBe(false)

    rerender({ open: false, owner: firstOwner.id })
    rerender({ open: true, owner: nextOwner.id })
    await act(async () => { await result.current.submit() })
    expect(withdrawAccount.mock.lastCall?.[0]).toBe(nextOwner.id)
    expect(cleanupMocks.cleanupWithdrawnFeedback).toHaveBeenLastCalledWith(nextOwner.id)
  })

  it('keeps one submit flight through delayed cookie cleanup and close-reopen', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999991',
      email: 'withdraw-flight@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })
    getWithdrawalCheck.mockResolvedValue(allowed)
    withdrawAccount.mockResolvedValue(undefined)
    let resolveCookie!: () => void
    const delayedCookieCleanup = new Promise<void>((resolve) => {
      resolveCookie = resolve
    })
    cleanupMocks.clearServerAccessToken.mockReturnValue(delayedCookieCleanup)

    const { result, rerender } = renderHook(({ open }) => useAccountWithdrawal(open), {
      initialProps: { open: true },
      wrapper: wrapper(queryClient),
    })
    await waitFor(() => expect(result.current.check).toEqual(allowed))

    let firstSubmit!: Promise<void>
    act(() => {
      firstSubmit = result.current.submit()
    })
    await waitFor(() => expect(cleanupMocks.clearServerAccessToken).toHaveBeenCalledOnce())
    expect(result.current.isSubmitting).toBe(true)

    const secondSubmit = result.current.submit()
    rerender({ open: false })
    rerender({ open: true })
    const thirdSubmit = result.current.submit()

    expect(withdrawAccount).toHaveBeenCalledOnce()
    expect(result.current.isSubmitting).toBe(true)

    await act(async () => {
      resolveCookie()
      await Promise.all([firstSubmit, secondSubmit, thirdSubmit])
    })

    expect(withdrawAccount).toHaveBeenCalledOnce()
    expect(cleanupMocks.router.replace).toHaveBeenCalledWith('/')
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

  it('re-invalidates local auth after delayed BFF cleanup and an interleaved login', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999984',
      email: 'withdraw-race@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })
    getWithdrawalCheck.mockResolvedValue(allowed)
    withdrawAccount.mockResolvedValue(undefined)
    let resolveCleanup!: () => void
    cleanupMocks.clearServerAccessToken.mockReturnValue(new Promise<void>((resolve) => {
      resolveCleanup = resolve
    }))
    const originalClearUser = useAuthStore.getState().clearUser
    const clearUser = vi.spyOn(useAuthStore.getState(), 'clearUser').mockImplementation(() => {
      originalClearUser()
    })

    const { result } = renderHook(() => useAccountWithdrawal(true), {
      wrapper: wrapper(queryClient),
    })
    let submitPromise!: Promise<void>
    act(() => {
      submitPromise = result.current.submit()
    })
    await waitFor(() => expect(cleanupMocks.clearServerAccessToken).toHaveBeenCalledOnce())
    expect(clearUser).toHaveBeenCalledOnce()

    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999985',
      email: 'new-login@test.com',
      name: 'New Login',
      profileImageUrl: null,
    })
    expect(useAuthStore.getState().user?.email).toBe('new-login@test.com')

    resolveCleanup()
    await act(async () => { await submitPromise })
    expect(clearUser).toHaveBeenCalledTimes(2)
    expect(useAuthStore.getState().user).toBeNull()
    clearUser.mockRestore()
  })

  it('clears user caches and navigates home in the required order after 204', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const userId = '99999999-9999-4999-8999-999999999986'
    useAuthStore.getState().setUser({
      id: userId,
      email: 'withdraw-cleanup@test.com',
      name: 'Withdraw',
      profileImageUrl: null,
    })
    getWithdrawalCheck.mockResolvedValue(allowed)
    withdrawAccount.mockResolvedValue(undefined)
    const order: string[] = []
    cleanupMocks.clearServerAccessToken.mockImplementationOnce(async () => {
      order.push('clear-server-access-token')
      throw new Error('cookie cleanup failed')
    })
    cleanupMocks.clearAnalyzeWorkflowStorage.mockImplementation(() => {
      order.push('clear-workflow-storage')
    })
    cleanupMocks.router.replace.mockImplementation(() => {
      order.push('router.replace')
    })
    cleanupMocks.router.refresh.mockImplementation(() => {
      order.push('router.refresh')
    })
    const clearQueryClient = vi.spyOn(queryClient, 'clear').mockImplementation(() => {
      order.push('query-client.clear')
      QueryClient.prototype.clear.call(queryClient)
    })
    const clearUser = vi.spyOn(useAuthStore.getState(), 'clearUser').mockImplementation(() => {
      order.push('auth.clearUser')
      useAuthStore.setState({ user: null, sessionInvalidated: true })
    })
    clearUser.mockClear()

    const cacheKeys = [
      ['account-withdrawal-check', userId],
      ['user-plan', userId],
      ['user-plan', userId],
      ['billing-transactions', userId, 0, 20],
      ['billing-transaction', userId, '11111111-1111-4111-8111-111111111141'],
      ['project-history', userId, 0, 5],
      ['workflow-sentinel', userId],
    ] as const
    cacheKeys.forEach((key) => queryClient.setQueryData(key, { cached: true }))

    const { result } = renderHook(() => useAccountWithdrawal(true), {
      wrapper: wrapper(queryClient),
    })

    await act(async () => { await result.current.submit() })

    expect(cleanupMocks.clearServerAccessToken).toHaveBeenCalledOnce()
    expect(clearQueryClient).toHaveBeenCalledOnce()
    expect(cleanupMocks.clearAnalyzeWorkflowStorage).toHaveBeenCalledOnce()
    expect(clearUser).toHaveBeenCalledTimes(2)
    expect(cleanupMocks.router.replace).toHaveBeenCalledWith('/')
    expect(cleanupMocks.router.refresh).toHaveBeenCalledOnce()
    expect(order).toEqual([
      'auth.clearUser',
      'clear-server-access-token',
      'auth.clearUser',
      'query-client.clear',
      'clear-workflow-storage',
      'router.replace',
      'router.refresh',
    ])
    cacheKeys.forEach((key) => expect(queryClient.getQueryData(key)).toBeUndefined())
    expect(useAuthStore.getState().user).toBeNull()
    clearUser.mockRestore()
  })
})
