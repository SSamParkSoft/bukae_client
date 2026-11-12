// @vitest-environment jsdom

import { cleanup, render, waitFor } from '@testing-library/react'
import { createElement, StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => ({
  refreshToken: vi.fn(),
  syncServerAccessToken: vi.fn(),
  clearServerAccessToken: vi.fn(),
  reportOperationalError: vi.fn(),
  createOperationalTraceId: vi.fn(() => 'oauth-test-trace'),
  router: { replace: vi.fn() },
}))

const userA: CurrentUser = {
  id: '99999999-9999-4999-8999-999999999981',
  email: 'a@test.com',
  name: 'User A',
  profileImageUrl: null,
}

const userB: CurrentUser = {
  id: '99999999-9999-4999-8999-999999999982',
  email: 'b@test.com',
  name: 'User B',
  profileImageUrl: null,
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })
  return { promise, resolve, reject }
}

vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }))
vi.mock('@/components/loading/AnalysisLoadingOverlay', () => ({ AnalysisLoadingOverlay: () => null }))
vi.mock('@/lib/services/auth', () => ({
  ApiResponseError: class MockApiResponseError extends Error { status = 500 },
  refreshToken: mocks.refreshToken,
}))
vi.mock('@/lib/services/authSession', () => ({
  syncServerAccessToken: mocks.syncServerAccessToken,
  clearServerAccessToken: mocks.clearServerAccessToken,
}))
vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({ reportOperationalError: mocks.reportOperationalError }))
vi.mock('@/lib/monitoring/operationalError', () => ({ createOperationalTraceId: mocks.createOperationalTraceId }))

import { OAuthFinalizeClient } from './OAuthFinalizeClient'

describe('OAuthFinalizeClient', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, sessionInvalidated: false })
    mocks.refreshToken.mockReset()
    mocks.syncServerAccessToken.mockReset()
    mocks.clearServerAccessToken.mockReset()
    mocks.reportOperationalError.mockReset()
    mocks.createOperationalTraceId.mockReturnValue('oauth-test-trace')
    mocks.router.replace.mockReset()
  })

  afterEach(() => {
    cleanup()
    useAuthStore.getState().clearUser()
  })

  it('reuses the pending finalize task across StrictMode replay and redirects once', async () => {
    mocks.refreshToken.mockResolvedValue({ accessToken: 'oauth-token' })
    mocks.syncServerAccessToken.mockResolvedValue(userA)

    render(createElement(StrictMode, null, createElement(OAuthFinalizeClient)))

    await waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith('/'))
    expect(mocks.refreshToken).toHaveBeenCalledOnce()
    expect(mocks.syncServerAccessToken).toHaveBeenCalledOnce()
    expect(mocks.router.replace).toHaveBeenCalledTimes(1)
    expect(useAuthStore.getState().user).toEqual(userA)
  })

  it('does not apply a successful finalize after the component unmounts', async () => {
    const refresh = deferred<{ accessToken: string }>()
    mocks.refreshToken.mockReturnValue(refresh.promise)
    mocks.syncServerAccessToken.mockResolvedValue(userA)

    const { unmount } = render(createElement(OAuthFinalizeClient))
    await waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())
    unmount()
    refresh.resolve({ accessToken: 'stale-oauth-token' })

    await waitFor(() => expect(mocks.syncServerAccessToken).toHaveBeenCalledWith('stale-oauth-token', expect.objectContaining({ generation: expect.any(Number), canRun: expect.any(Function) })))
    expect(mocks.syncServerAccessToken.mock.calls[0]?.[1]?.canRun()).toBe(false)
    await Promise.resolve()
    expect(mocks.router.replace).not.toHaveBeenCalled()
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('does not clean up or redirect after a newer login wins the generation race', async () => {
    const refresh = deferred<{ accessToken: string }>()
    mocks.refreshToken.mockReturnValue(refresh.promise)
    mocks.syncServerAccessToken.mockResolvedValue(userA)

    render(createElement(OAuthFinalizeClient))
    await waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())
    useAuthStore.getState().setUser(userB)
    refresh.resolve({ accessToken: 'stale-oauth-token' })

    await waitFor(() => expect(mocks.syncServerAccessToken).toHaveBeenCalledWith('stale-oauth-token', expect.objectContaining({ generation: expect.any(Number), canRun: expect.any(Function) })))
    expect(mocks.syncServerAccessToken.mock.calls[0]?.[1]?.canRun()).toBe(false)
    await Promise.resolve()
    expect(mocks.clearServerAccessToken).not.toHaveBeenCalled()
    expect(mocks.router.replace).not.toHaveBeenCalled()
    expect(useAuthStore.getState().user).toEqual(userB)
  })

  it('clears the server session before redirecting an active finalize failure', async () => {
    mocks.refreshToken.mockRejectedValue(new Error('refresh unavailable'))
    mocks.clearServerAccessToken.mockResolvedValue(true)

    render(createElement(OAuthFinalizeClient))

    await waitFor(() => expect(mocks.clearServerAccessToken).toHaveBeenCalledWith(expect.objectContaining({ generation: expect.any(Number), canRun: expect.any(Function) })))
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith('/login?notice=auth-failed'))
    expect(useAuthStore.getState().user).toBeNull()
  })
})
