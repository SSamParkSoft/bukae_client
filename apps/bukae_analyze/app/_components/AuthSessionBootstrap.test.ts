// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from '@testing-library/react'
import { createElement, StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => ({
  refreshToken: vi.fn(),
  syncServerAccessToken: vi.fn(),
  clearServerAccessToken: vi.fn(),
  pathname: '/projects',
}))

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }))
vi.mock('@/lib/services/auth', () => ({ refreshToken: mocks.refreshToken }))
vi.mock('@/lib/services/authSession', () => ({
  syncServerAccessToken: mocks.syncServerAccessToken,
  clearServerAccessToken: mocks.clearServerAccessToken,
}))

import { AuthSessionBootstrap } from './AuthSessionBootstrap'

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

describe('AuthSessionBootstrap', () => {
  let originalFetch: typeof fetch

  beforeEach(() => {
    originalFetch = globalThis.fetch
    mocks.refreshToken.mockReset()
    mocks.syncServerAccessToken.mockReset()
    mocks.clearServerAccessToken.mockReset().mockResolvedValue(undefined)
    mocks.pathname = '/projects'
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    cleanup()
    globalThis.fetch = originalFetch
    useAuthStore.getState().clearUser()
  })

  it('does not restore a stale session response after logout and a new login', async () => {
    const sessionResponse = deferred<Response>()
    globalThis.fetch = vi.fn().mockReturnValue(sessionResponse.promise)
    useAuthStore.getState().setUser(userA)

    render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledOnce())

    useAuthStore.getState().clearUser()
    useAuthStore.getState().setUser(userB)
    sessionResponse.resolve(new Response(JSON.stringify({ user: userA }), { status: 200 }))

    await act(async () => {
      await sessionResponse.promise
      await Promise.resolve()
    })

    await waitFor(() => expect(useAuthStore.getState().user).toEqual(userB))
    expect(useAuthStore.getState().sessionInvalidated).toBe(false)
  })

  it('synchronizes a session response after StrictMode replays the effect', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: userA }), { status: 200 }))
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    render(createElement(StrictMode, null, createElement(AuthSessionBootstrap)))

    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledOnce())
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(userA))
  })

  it('reuses the pending session request when pathname changes', async () => {
    const sessionResponse = deferred<Response>()
    const fetchMock = vi.fn().mockReturnValue(sessionResponse.promise)
    globalThis.fetch = fetchMock
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    const { rerender } = render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())

    mocks.pathname = '/home'
    rerender(createElement(AuthSessionBootstrap))
    expect(fetchMock).toHaveBeenCalledOnce()

    sessionResponse.resolve(new Response(JSON.stringify({ user: userA }), { status: 200 }))
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(userA))
  })

  it('does not apply a stale refreshed session after logout and a new login', async () => {
    const refresh = deferred<{ accessToken: string }>()
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    mocks.refreshToken.mockReturnValue(refresh.promise)
    mocks.syncServerAccessToken.mockResolvedValue(userA)
    useAuthStore.getState().setUser(userA)

    render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())

    useAuthStore.getState().clearUser()
    useAuthStore.getState().setUser(userB)
    refresh.resolve({ accessToken: 'stale-token' })

    await waitFor(() => expect(mocks.syncServerAccessToken).toHaveBeenCalledWith(
      'stale-token',
      expect.objectContaining({ generation: expect.any(Number) }),
    ))
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(userB))
    expect(mocks.clearServerAccessToken).not.toHaveBeenCalled()
  })
})
