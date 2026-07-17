import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from './auth'
import {
  clearServerAccessToken,
  syncServerAccessToken,
} from './authSession'
import { useAuthStore } from '@/store/useAuthStore'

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
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve
  })
  return { promise, resolve }
}

function currentGenerationGuard(generation: number) {
  return {
    generation,
    canRun: () => {
      const state = useAuthStore.getState()
      return !state.sessionInvalidated && state.sessionGeneration === generation
    },
  }
}

describe('auth session mutation queue', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    useAuthStore.getState().clearUser()
  })

  it('rechecks a guarded sync at queue execution and skips the stale POST', async () => {
    const blockerResponse = deferred<Response>()
    fetchMock.mockReturnValueOnce(blockerResponse.promise)
    useAuthStore.getState().setUser(userA)
    const capturedGeneration = useAuthStore.getState().sessionGeneration

    const blockingSync = syncServerAccessToken('blocking-token')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())

    const guardedSync = syncServerAccessToken(
      'stale-token',
      currentGenerationGuard(capturedGeneration),
    )
    useAuthStore.getState().clearUser()
    blockerResponse.resolve(new Response(JSON.stringify({ user: userA }), { status: 200 }))

    await expect(blockingSync).resolves.toEqual(userA)
    await expect(guardedSync).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('serializes stale POST, DELETE, and explicit new-login POST in completion order', async () => {
    const stalePost = deferred<Response>()
    const deleteRequest = deferred<Response>()
    const explicitPost = deferred<Response>()
    fetchMock
      .mockReturnValueOnce(stalePost.promise)
      .mockReturnValueOnce(deleteRequest.promise)
      .mockReturnValueOnce(explicitPost.promise)

    useAuthStore.getState().setUser(userA)
    const capturedGeneration = useAuthStore.getState().sessionGeneration
    const completionOrder: string[] = []
    const staleSync = syncServerAccessToken(
      'stale-token',
      currentGenerationGuard(capturedGeneration),
    ).then((user) => {
      completionOrder.push('stale-post')
      return user
    })
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())

    useAuthStore.getState().clearUser()
    const clearPromise = clearServerAccessToken().then(() => {
      completionOrder.push('delete')
    })
    const explicitSync = syncServerAccessToken('new-token').then((user) => {
      completionOrder.push('explicit-post')
      return user
    })

    expect(fetchMock).toHaveBeenCalledOnce()
    stalePost.resolve(new Response(JSON.stringify({ user: userA }), { status: 200 }))
    const staleUser = await staleSync
    if (!staleUser) throw new Error('stale sync should return its completed response')
    expect(staleUser).toEqual(userA)
    expect(useAuthStore.getState().syncUserIfCurrent(staleUser, capturedGeneration)).toBe(false)

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: 'DELETE' })
    deleteRequest.resolve(new Response(null, { status: 200 }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ accessToken: 'new-token' }),
    })
    explicitPost.resolve(new Response(JSON.stringify({ user: userB }), { status: 200 }))

    await Promise.all([clearPromise, explicitSync])
    useAuthStore.getState().setUser(userB)
    expect(completionOrder).toEqual(['stale-post', 'delete', 'explicit-post'])
    expect(useAuthStore.getState().user).toEqual(userB)
  })
})
