import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loginWithPassword, logoutWithAccessToken } from './auth'

describe('credential auth service', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.com')
    vi.restoreAllMocks()
  })

  it('posts credentials to the upstream login endpoint and parses the strict token body', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({
        accessToken: 'access-token',
        accessExpiresIn: 3600,
        tokenType: 'Bearer',
      }), { status: 200 }),
    )

    await expect(loginWithPassword('fixture-id', 'fixture-password')).resolves.toEqual({
      accessToken: 'access-token',
      accessExpiresIn: 3600,
      tokenType: 'Bearer',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ id: 'fixture-id', password: 'fixture-password' }),
      }),
    )
  })

  it('rejects a login response that contains refresh fields', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({
        accessToken: 'access-token',
        accessExpiresIn: 3600,
        tokenType: 'Bearer',
        refreshToken: 'refresh-token',
      }), { status: 200 }),
    )

    await expect(loginWithPassword('fixture-id', 'fixture-password')).rejects.toThrow()
  })

  it('sends the access token directly for compensation logout', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }))

    await logoutWithAccessToken('access-token')

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/auth/logout',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: 'Bearer access-token' },
      }),
    )
  })
})
