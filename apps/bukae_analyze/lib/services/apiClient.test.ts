import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/store/useAuthStore'

const mocks = vi.hoisted(() => {
  class MockApiResponseError extends Error {
    status: number

    constructor(message: string, status: number) {
      super(message)
      this.status = status
    }
  }

  return {
    ApiResponseError: MockApiResponseError,
    refreshToken: vi.fn(),
    syncServerAccessToken: vi.fn(),
    clearServerAccessToken: vi.fn(),
    apiFetchViaProxy: vi.fn(),
  }
})

vi.mock('./auth', () => ({
  ApiResponseError: mocks.ApiResponseError,
  refreshToken: mocks.refreshToken,
}))
vi.mock('./authSession', () => ({
  syncServerAccessToken: mocks.syncServerAccessToken,
  clearServerAccessToken: mocks.clearServerAccessToken,
}))
vi.mock('./apiFetchCore', () => ({ apiFetchViaProxy: mocks.apiFetchViaProxy }))

import { apiFetch } from './apiClient'

const userA = {
  id: '99999999-9999-4999-8999-999999999981',
  email: 'a@test.com',
  name: 'User A',
  profileImageUrl: null,
}

const userB = {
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

describe('apiFetch auth refresh generation', () => {
  beforeEach(() => {
    mocks.refreshToken.mockReset()
    mocks.syncServerAccessToken.mockReset()
    mocks.clearServerAccessToken.mockReset().mockResolvedValue(undefined)
    mocks.apiFetchViaProxy.mockReset()
    useAuthStore.getState().clearUser()
  })

  afterEach(() => {
    useAuthStore.getState().clearUser()
  })

  it('does not overwrite a newer login with a stale refresh response', async () => {
    const refresh = deferred<{ accessToken: string }>()
    const firstResponse = new Response(null, { status: 401 })
    const retryResponse = new Response(null, { status: 200 })
    mocks.apiFetchViaProxy.mockResolvedValueOnce(firstResponse).mockResolvedValueOnce(retryResponse)
    mocks.refreshToken.mockReturnValue(refresh.promise)
    mocks.syncServerAccessToken.mockResolvedValue(userA)
    useAuthStore.getState().setUser(userA)

    const request = apiFetch('/api/v1/user/profile')
    await vi.waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())

    useAuthStore.getState().clearUser()
    useAuthStore.getState().setUser(userB)
    refresh.resolve({ accessToken: 'stale-token' })

    await expect(request).resolves.toBe(retryResponse)
    expect(useAuthStore.getState().user).toEqual(userB)
  })

  it('does not clear a newer login when an old refresh fails with auth error', async () => {
    const refresh = deferred<{ accessToken: string }>()
    mocks.apiFetchViaProxy.mockResolvedValueOnce(new Response(null, { status: 401 }))
    mocks.refreshToken.mockReturnValue(refresh.promise)
    useAuthStore.getState().setUser(userA)

    const request = apiFetch('/api/v1/user/profile')
    await vi.waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())

    useAuthStore.getState().clearUser()
    useAuthStore.getState().setUser(userB)
    refresh.reject(new mocks.ApiResponseError('refresh failed', 401))

    await expect(request).rejects.toThrow('refresh failed')
    expect(mocks.clearServerAccessToken).not.toHaveBeenCalled()
    expect(useAuthStore.getState().user).toEqual(userB)
    expect(useAuthStore.getState().sessionInvalidated).toBe(false)
  })

  it('clears the active session when the refreshed request remains unauthorized', async () => {
    mocks.apiFetchViaProxy
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    mocks.refreshToken.mockResolvedValue({ accessToken: 'current-token' })
    mocks.syncServerAccessToken.mockResolvedValue(userA)
    useAuthStore.getState().setUser(userA)

    const request = apiFetch('/api/v1/user/profile')

    await expect(request).rejects.toThrow('인증이 만료되었습니다. 다시 로그인해주세요')
    expect(mocks.clearServerAccessToken).toHaveBeenCalledOnce()
    expect(useAuthStore.getState().user).toBeNull()
    expect(useAuthStore.getState().sessionInvalidated).toBe(true)
  })

  it('does not reuse an in-flight refresh attempt across session generations', async () => {
    const firstRefresh = deferred<{ accessToken: string }>()
    const secondRefresh = deferred<{ accessToken: string }>()
    let requestCount = 0
    mocks.apiFetchViaProxy.mockImplementation(async () => {
      requestCount += 1
      return new Response(null, { status: requestCount <= 2 ? 401 : 200 })
    })
    mocks.refreshToken
      .mockReturnValueOnce(firstRefresh.promise)
      .mockReturnValueOnce(secondRefresh.promise)
    mocks.syncServerAccessToken
      .mockResolvedValueOnce(userA)
      .mockResolvedValueOnce(userB)
    useAuthStore.getState().setUser(userA)

    const firstRequest = apiFetch('/api/v1/user/profile')
    await vi.waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledOnce())

    useAuthStore.getState().clearUser()
    useAuthStore.getState().setUser(userB)
    const secondRequest = apiFetch('/api/v1/user/profile')
    await vi.waitFor(() => expect(mocks.refreshToken).toHaveBeenCalledTimes(2))

    firstRefresh.resolve({ accessToken: 'old-token' })
    secondRefresh.resolve({ accessToken: 'new-token' })
    await expect(Promise.all([firstRequest, secondRequest])).resolves.toHaveLength(2)
    expect(mocks.refreshToken).toHaveBeenCalledTimes(2)
    expect(mocks.syncServerAccessToken).toHaveBeenCalledTimes(2)
    expect(useAuthStore.getState().user).toEqual(userB)
  })
})
