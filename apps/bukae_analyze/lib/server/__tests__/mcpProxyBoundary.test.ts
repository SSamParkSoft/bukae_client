import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
vi.mock('@/lib/monitoring/sentry', () => ({ captureAppError: vi.fn(), classifyApiError: vi.fn() }))
vi.mock('next/headers', () => ({ cookies: vi.fn() }))
import { DELETE } from '@/app/api/v1/[...path]/route'
import { isMcpManagementPath } from '../mcpManagementPath'

describe('MCP management has no permissive proxy alias', () => {
  it.each([
    ['me', 'mcp-connections', 'id'],
    ['me', 'mcp-connections', 'id', ''],
    ['me/mcp-connections/id'],
    ['%2fme', 'mcp-connections', 'id'],
    ['me;', 'mcp-connections', 'id'],
    ['me', '', 'mcp-connections', 'id'],
    ['me%2fmcp-connections%2fid'],
    ['me', '%6dcp-connections', 'id'],
    ['me', 'foo', '..', 'mcp-connections', 'id'],
    ['..', 'v1', 'me', 'mcp-connections', 'id'],
    ['..', '..', 'api', 'v1', 'me', 'mcp-connections', 'id'],
    ['%2e%2e', 'v1', 'me', 'mcp-connections', 'id'],
    ['me', 'mcp-connections;ignored', 'id'],
  ])('blocks %j before session lookup/upstream', async (...segments) => {
    const response = await DELETE(new NextRequest('https://app.example/api/v1/me/mcp-connections/id', { method: 'DELETE' }), { params: Promise.resolve({ path: segments }) })
    expect(response.status).toBe(404)
  })
  it('leaves other API paths outside this guard', () => {
    expect(isMcpManagementPath(['user', 'billing'])).toBe(false)
    expect(isMcpManagementPath(['me', 'other'])).toBe(false)
  })
})
