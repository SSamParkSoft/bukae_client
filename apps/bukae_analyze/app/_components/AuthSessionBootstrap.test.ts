// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from '@testing-library/react'
import { createElement, StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiResponseError, type CurrentUser } from '@/lib/services/auth'
import { ServiceResponseError } from '@/lib/services/apiError'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => ({
  refreshToken: vi.fn(),
  syncServerAccessToken: vi.fn(),
  clearServerAccessToken: vi.fn(),
  pathname: '/projects',
}))

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }))
vi.mock('@/lib/services/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/services/auth')>(),
  refreshToken: mocks.refreshToken,
}))
vi.mock('@/lib/services/authSession', () => ({
  syncServerAccessToken: mocks.syncServerAccessToken,
  clearServerAccessToken: mocks.clearServerAccessToken,
}))

import {
  acquireAuthSessionBootstrap,
  AuthSessionBootstrap,
} from './AuthSessionBootstrap'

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

  it('does not rerun a settled bootstrap on a same-generation pathname change', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: userA }), { status: 200 }),
    )
    globalThis.fetch = fetchMock
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    const { rerender } = render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(userA))

    mocks.pathname = '/home'
    rerender(createElement(AuthSessionBootstrap))
    await act(async () => { await Promise.resolve() })
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('shares one pending task with a landing entry consumer', async () => {
    const sessionResponse = deferred<Response>()
    const fetchMock = vi.fn().mockReturnValue(sessionResponse.promise)
    globalThis.fetch = fetchMock
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    const landingLease = acquireAuthSessionBootstrap()
    sessionResponse.resolve(new Response(JSON.stringify({ user: userA }), { status: 200 }))

    await expect(landingLease.promise).resolves.toEqual(userA)
    landingLease.release()
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(useAuthStore.getState().user).toEqual(userA)
  })

  it('does not deliver a shared result to a released landing consumer', async () => {
    const sessionResponse = deferred<Response>()
    globalThis.fetch = vi.fn().mockReturnValue(sessionResponse.promise)
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledOnce())
    const landingLease = acquireAuthSessionBootstrap()
    landingLease.release()
    sessionResponse.resolve(new Response(JSON.stringify({ user: userA }), { status: 200 }))

    await expect(landingLease.promise).resolves.toBeNull()
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(userA))
  })

  it('starts a fresh check after settlement so a long-idle CTA can refresh', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: userA }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    globalThis.fetch = fetchMock
    mocks.refreshToken.mockResolvedValue({ accessToken: 'renewed-token' })
    mocks.syncServerAccessToken.mockResolvedValue(userA)
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    const initialLease = acquireAuthSessionBootstrap()
    await expect(initialLease.promise).resolves.toEqual(userA)
    initialLease.release()

    const idleLease = acquireAuthSessionBootstrap()
    await expect(idleLease.promise).resolves.toEqual(userA)
    idleLease.release()

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(mocks.refreshToken).toHaveBeenCalledOnce()
    expect(mocks.syncServerAccessToken).toHaveBeenCalledWith(
      'renewed-token',
      expect.objectContaining({ generation: expect.any(Number) }),
    )
  })

  it('stays checking until rejected refresh credentials confirm a guest session', async () => {
    const refresh = deferred<{ accessToken: string }>()
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    mocks.refreshToken.mockReturnValue(refresh.promise)
    useAuthStore.setState({ user: null, sessionInvalidated: false, sessionBootstrapStatus: 'checking' })

    render(createElement(AuthSessionBootstrap))
    await waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())
    expect(useAuthStore.getState().sessionBootstrapStatus).toBe('checking')

    refresh.reject(new ApiResponseError('Expired refresh token', 401))

    await waitFor(() => expect(useAuthStore.getState().sessionBootstrapStatus).toBe('guest'))
    expect(useAuthStore.getState().sessionInvalidated).toBe(true)
    expect(mocks.clearServerAccessToken).toHaveBeenCalledOnce()
  })

  it('leaves a verified user intact when the automatic session request is unavailable', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
    useAuthStore.getState().setUser(userA)

    render(createElement(AuthSessionBootstrap))

    await waitFor(() => expect(useAuthStore.getState().sessionBootstrapStatus).toBe('unavailable'))
    expect(useAuthStore.getState()).toMatchObject({ user: userA, sessionInvalidated: false })
    expect(mocks.refreshToken).not.toHaveBeenCalled()
    expect(mocks.clearServerAccessToken).not.toHaveBeenCalled()
  })

  it('preserves a same-generation renewal when an older bootstrap fails', async () => {
    const pending = deferred<Response>()
    globalThis.fetch = vi.fn().mockReturnValue(pending.promise)
    useAuthStore.getState().setUser(userA)

    const lease = acquireAuthSessionBootstrap()
    const state = useAuthStore.getState()
    state.syncUserIfCurrent(userB, state.sessionGeneration)
    pending.resolve(new Response(null, { status: 503 }))

    await expect(lease.promise).resolves.toEqual(userB)
    expect(useAuthStore.getState().sessionBootstrapStatus).toBe('authenticated')
    lease.release()
  })

  it('keeps a newer guest state after a stale session request fails', async () => {
    const sessionResponse = deferred<Response>()
    globalThis.fetch = vi.fn().mockReturnValue(sessionResponse.promise)
    useAuthStore.getState().setUser(userA)

    const lease = acquireAuthSessionBootstrap()
    useAuthStore.getState().clearUser()
    sessionResponse.resolve(new Response(null, { status: 503 }))

    await expect(lease.promise).resolves.toBeNull()
    lease.release()
    expect(useAuthStore.getState().sessionBootstrapStatus).toBe('guest')
  })

  it.each([
    ['network failure', new TypeError('Network unavailable')],
    ['refresh server failure', new ApiResponseError('Refresh unavailable', 503)],
    ['refresh origin rejection', new ApiResponseError('Origin rejected', 403)],
  ])('reports %s as unavailable without clearing the session', async (_label, error) => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    mocks.refreshToken.mockRejectedValue(error)
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    render(createElement(AuthSessionBootstrap))

    await waitFor(() => expect(useAuthStore.getState().sessionBootstrapStatus).toBe('unavailable'))
    expect(useAuthStore.getState().sessionInvalidated).toBe(false)
    expect(mocks.clearServerAccessToken).not.toHaveBeenCalled()
  })

  it('reports a transient server session sync failure as unavailable', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }))
    mocks.refreshToken.mockResolvedValue({ accessToken: 'renewed-token' })
    mocks.syncServerAccessToken.mockRejectedValue(new ServiceResponseError('Sync unavailable', 503))
    useAuthStore.setState({ user: null, sessionInvalidated: false })

    render(createElement(AuthSessionBootstrap))

    await waitFor(() => expect(useAuthStore.getState().sessionBootstrapStatus).toBe('unavailable'))
    expect(mocks.clearServerAccessToken).not.toHaveBeenCalled()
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
