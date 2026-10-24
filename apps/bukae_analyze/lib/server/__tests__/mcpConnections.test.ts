import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const state = vi.hoisted(() => ({ values: new Map<string, string>() }))
vi.mock('next/headers', () => ({ cookies: async () => ({ get: (key: string) => {
  const value = state.values.get(key)
  return value ? { value } : undefined
} }) }))
import { mcpConnectionsRequest, issueMcpCsrf, MCP_CSRF_COOKIE } from '../mcpConnections'

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_MCP_ENABLED', 'true')
  vi.stubEnv('MCP_APP_ORIGIN', 'https://app.example')
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://backend.example')
  state.values.clear()
  state.values.set('bukae_server_access_token', 'web-session')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
})

describe('MCP connection BFF', () => {
  const request = (headers: Record<string, string> = {}) => new NextRequest('https://app.example/api/v1/me/mcp-connections/id', { method: 'DELETE', headers })
  it.each<Record<string, string>>([
    {},
    { origin: 'https://evil.example', 'x-mcp-csrf': 'a'.repeat(64) },
    { origin: 'https://app.example' },
    { origin: 'https://app.example', 'x-mcp-csrf': 'b'.repeat(64) },
  ])('blocks invalid origin or CSRF before upstream: %j', async (headers) => {
    state.values.set(MCP_CSRF_COOKIE, 'a'.repeat(64))
    expect((await mcpConnectionsRequest(request(headers), 'id')).status).toBe(403)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('uses only web session bearer and excludes inbound credentials', async () => {
    state.values.set(MCP_CSRF_COOKIE, 'a'.repeat(64))
    const response = await mcpConnectionsRequest(request({ origin: 'https://app.example', 'x-mcp-csrf': 'a'.repeat(64), authorization: 'Bearer attacker' }), 'id')
    expect(response.status).toBe(204)
    const [url, options] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('https://backend.example/api/v1/me/mcp-connections/id')
    expect(new Headers(options?.headers).get('authorization')).toBe('Bearer web-session')
    expect(new Headers(options?.headers).has('cookie')).toBe(false)
  })
  it('requires web session even with incoming bearer', async () => {
    state.values.clear()
    expect((await issueMcpCsrf()).status).toBe(401)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('issues an uncacheable HttpOnly CSRF cookie', async () => {
    const response = await issueMcpCsrf()
    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toContain('HttpOnly')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect((await response.json()).csrfToken).toMatch(/^[a-f0-9]{64}$/)
  })
  it('defaults off', async () => {
    vi.stubEnv('NEXT_PUBLIC_MCP_ENABLED', '')
    expect((await issueMcpCsrf()).status).toBe(404)
    expect((await mcpConnectionsRequest(request(), 'id')).status).toBe(404)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('rejects path-shaped identifiers', async () => {
    expect((await mcpConnectionsRequest(request(), '../users')).status).toBe(404)
    expect(fetch).not.toHaveBeenCalled()
  })
})
