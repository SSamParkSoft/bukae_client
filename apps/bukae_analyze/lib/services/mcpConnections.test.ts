import { beforeEach, describe, expect, it, vi } from 'vitest'
const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('./apiClient', () => ({ apiFetch }))
import { getMcpConnections, revokeMcpConnection } from './mcpConnections'
beforeEach(() => vi.resetAllMocks())
describe('MCP connections service', () => {
  it('validates the contract and strips unexpected credential fields', async () => {
    apiFetch.mockResolvedValue(Response.json({ connections: [{ id: 'id', clientName: 'Test app', scopes: ['reference:read'], connectedAt: '2026-10-24T01:00:00Z', accessToken: 'must-not-pass' }] }))
    expect(await getMcpConnections()).toEqual([{ id: 'id', clientName: 'Test app', scopes: ['reference:read'], connectedAt: '2026-10-24T01:00:00Z' }])
  })
  it('rejects malformed contract', async () => {
    apiFetch.mockResolvedValue(Response.json({ connections: [{ id: 'id' }] }))
    await expect(getMcpConnections()).rejects.toThrow()
  })
  it('gets BFF nonce then sends only id and CSRF header', async () => {
    apiFetch.mockResolvedValueOnce(Response.json({ csrfToken: 'a'.repeat(64) })).mockResolvedValueOnce(new Response(null, { status: 204 }))
    await revokeMcpConnection('id')
    expect(apiFetch.mock.calls).toEqual([
      ['/api/v1/me/mcp-connections/csrf', { cache: 'no-store' }],
      ['/api/v1/me/mcp-connections/id', { method: 'DELETE', headers: { 'x-mcp-csrf': 'a'.repeat(64) } }],
    ])
  })
  it('does not mutate if nonce retrieval fails', async () => {
    apiFetch.mockResolvedValue(new Response(null, { status: 403 }))
    await expect(revokeMcpConnection('id')).rejects.toThrow()
    expect(apiFetch).toHaveBeenCalledOnce()
  })
})
