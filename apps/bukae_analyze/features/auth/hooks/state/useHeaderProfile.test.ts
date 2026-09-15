// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => ({
  clearAnalyzeWorkflowStorage: vi.fn(),
  getUserPlan: vi.fn(),
  logout: vi.fn(),
  router: {
    replace: vi.fn(),
    refresh: vi.fn(),
  },
}))

vi.mock('@/lib/services/auth', () => ({ logout: mocks.logout }))
vi.mock('@/lib/storage/analyzeWorkflowStorage', () => ({
  clearAnalyzeWorkflowStorage: mocks.clearAnalyzeWorkflowStorage,
}))
vi.mock('@/lib/services/plan', () => ({ getUserPlan: mocks.getUserPlan }))
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }))

import { useHeaderProfile } from './useHeaderProfile'

const currentUser: CurrentUser = {
  id: '99999999-9999-4999-8999-999999999985',
  email: 'header-cleanup@test.com',
  name: 'Header User',
  profileImageUrl: null,
}

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useHeaderProfile', () => {
  beforeEach(() => {
    mocks.clearAnalyzeWorkflowStorage.mockReset()
    mocks.getUserPlan.mockReset()
    mocks.logout.mockReset()
    mocks.router.replace.mockReset()
    mocks.router.refresh.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('clears React Query and local workflow state during normal logout', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    mocks.logout.mockResolvedValue(undefined)
    mocks.getUserPlan.mockResolvedValue({ planName: 'beta' })
    useAuthStore.getState().setUser(currentUser)
    queryClient.setQueryData(['user-plan', currentUser.id], { balance: 3_000 })
    const clearQueryClient = vi.spyOn(queryClient, 'clear')

    const { result } = renderHook(() => useHeaderProfile(currentUser), {
      wrapper: wrapper(queryClient),
    })

    await act(async () => { await result.current.handleLogout() })

    expect(mocks.clearAnalyzeWorkflowStorage).toHaveBeenCalledOnce()
    expect(clearQueryClient).toHaveBeenCalledOnce()
    expect(mocks.logout).toHaveBeenCalledOnce()
    expect(useAuthStore.getState().user).toBeNull()
    expect(queryClient.getQueryData(['user-plan', currentUser.id])).toBeUndefined()
    expect(mocks.router.replace).toHaveBeenCalledWith('/login')
  })

  it('does not restore the SSR fallback after the session is invalidated', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    useAuthStore.getState().setUser(currentUser)
    expect(useAuthStore.getState().sessionInvalidated).toBe(false)
    useAuthStore.getState().clearUser()
    expect(useAuthStore.getState().sessionInvalidated).toBe(true)

    const { result } = renderHook(() => useHeaderProfile(currentUser), {
      wrapper: wrapper(queryClient),
    })

    expect(result.current.name).toBe('')
    expect(result.current.email).toBeNull()
    expect(mocks.getUserPlan).not.toHaveBeenCalled()
  })
})
