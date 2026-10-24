import { z } from 'zod'
import type { McpConnection } from '@/lib/types/domain/mcpConnections'
import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { mapMcpConnections } from './mappers/mcpConnectionsMapper'

const endpoint = '/api/v1/me/mcp-connections'
const CsrfSchema = z.object({ csrfToken: z.string().regex(/^[a-f0-9]{64}$/) })

export async function getMcpConnections(): Promise<McpConnection[]> {
  const response = await apiFetch(endpoint, { cache: 'no-store' })
  await throwServiceResponseError(response, '연결된 앱 조회 실패')
  return mapMcpConnections(await response.json())
}

export async function revokeMcpConnection(connectionId: string): Promise<void> {
  // Obtain a BFF-only nonce immediately before mutation; no OAuth credentials enter the browser.
  const csrf = await apiFetch(`${endpoint}/csrf`, { cache: 'no-store' })
  await throwServiceResponseError(csrf, '연결 해제 준비 실패')
  const { csrfToken } = CsrfSchema.parse(await csrf.json())
  const response = await apiFetch(`${endpoint}/${encodeURIComponent(connectionId)}`, {
    method: 'DELETE', headers: { 'x-mcp-csrf': csrfToken },
  })
  await throwServiceResponseError(response, '연결 해제 실패')
}
