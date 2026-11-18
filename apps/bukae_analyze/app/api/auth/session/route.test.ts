import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SERVER_ACCESS_TOKEN_COOKIE } from '@/lib/auth/sessionCookie'
import { ApiResponseError, fetchCurrentUserWithToken } from '@/lib/services/auth'
import { GET, POST } from './route'

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'existing-token' }) }),
}))

vi.mock('@/lib/services/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/services/auth')>(),
  fetchCurrentUserWithToken: vi.fn(),
}))

vi.mock('@/lib/monitoring/sentry', () => ({
  captureAppError: vi.fn(),
  classifyApiError: vi.fn(),
  getErrorStatus: vi.fn(),
}))

describe.each([
  ['GET', GET],
  ['POST', () => POST(new Request('http://localhost/api/auth/session', {
    method: 'POST',
    body: JSON.stringify({ accessToken: 'renewed-token' }),
  }))],
] as const)('%s auth session route', (_method, requestSession) => {
  const fetchCurrentUser = vi.mocked(fetchCurrentUserWithToken)

  beforeEach(() => {
    fetchCurrentUser.mockReset()
  })

  it('returns 503 without changing the access cookie during an upstream failure', async () => {
    fetchCurrentUser.mockRejectedValue(new ApiResponseError('Auth state unavailable', 503))

    const response = await requestSession()

    expect(response.status).toBe(503)
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('returns 401 and clears the access cookie when the token is rejected', async () => {
    fetchCurrentUser.mockRejectedValue(new ApiResponseError('Invalid access token', 401))

    const response = await requestSession()

    expect(response.status).toBe(401)
    expect(response.cookies.get(SERVER_ACCESS_TOKEN_COOKIE)).toMatchObject({ value: '', maxAge: 0 })
  })
})
