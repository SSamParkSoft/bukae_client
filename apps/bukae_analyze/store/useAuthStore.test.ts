import { afterEach, describe, expect, it } from 'vitest'
import { useAuthStore } from './useAuthStore'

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

describe('useAuthStore session generation', () => {
  afterEach(() => {
    useAuthStore.getState().clearUser()
  })

  it('increments generations for explicit establishment and invalidation', () => {
    const initialGeneration = useAuthStore.getState().sessionGeneration

    useAuthStore.getState().setUser(userA)
    expect(useAuthStore.getState()).toMatchObject({
      user: userA,
      sessionInvalidated: false,
      sessionGeneration: initialGeneration + 1,
    })

    useAuthStore.getState().clearUser()
    expect(useAuthStore.getState()).toMatchObject({
      user: null,
      sessionInvalidated: true,
      sessionGeneration: initialGeneration + 2,
      sessionBootstrapStatus: 'guest',
    })
  })

  it('only synchronizes a user for the captured active generation', () => {
    useAuthStore.getState().setUser(userA)
    const capturedGeneration = useAuthStore.getState().sessionGeneration

    expect(useAuthStore.getState().syncUserIfCurrent(userB, capturedGeneration)).toBe(true)
    expect(useAuthStore.getState().user).toEqual(userB)
    expect(useAuthStore.getState().sessionGeneration).toBe(capturedGeneration)

    useAuthStore.getState().setUser(userA)
    expect(useAuthStore.getState().syncUserIfCurrent(userB, capturedGeneration)).toBe(false)
    expect(useAuthStore.getState().user).toEqual(userA)
  })

  it('does not conditionally clear a newer session', () => {
    useAuthStore.getState().setUser(userA)
    const capturedGeneration = useAuthStore.getState().sessionGeneration
    useAuthStore.getState().setUser(userB)

    expect(useAuthStore.getState().clearUserIfCurrent(capturedGeneration)).toBe(false)
    expect(useAuthStore.getState().user).toEqual(userB)
    expect(useAuthStore.getState().sessionInvalidated).toBe(false)
  })
})
