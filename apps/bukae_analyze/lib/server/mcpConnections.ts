import { randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { mapMcpConnections } from '@/lib/services/mappers/mcpConnectionsMapper'
import { SERVER_ACCESS_TOKEN_COOKIE } from '@/lib/auth/sessionCookie'

export const MCP_CSRF_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-bukae_mcp_csrf' : 'bukae_mcp_csrf'
const noStore = { 'Cache-Control': 'no-store' }
const failure = (status: number) => NextResponse.json({ message: status === 403 ? '요청을 확인할 수 없습니다. 다시 시도해 주세요.' : '연결된 앱 요청을 처리할 수 없습니다.' }, { status, headers: noStore })

export async function issueMcpCsrf(): Promise<NextResponse> {
  if (process.env.NEXT_PUBLIC_MCP_ENABLED !== 'true') return failure(404)
  const store = await cookies()
  if (!store.get(SERVER_ACCESS_TOKEN_COOKIE)?.value) return failure(401)
  // HttpOnly + __Host- in production prevents script access and sibling-domain cookie injection.
  const existing = store.get(MCP_CSRF_COOKIE)?.value
  const csrfToken = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : randomBytes(32).toString('hex')
  const response = NextResponse.json({ csrfToken }, { headers: noStore })
  response.cookies.set(MCP_CSRF_COOKIE, csrfToken, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 3600,
  })
  return response
}

export async function mcpConnectionsRequest(request: NextRequest, connectionId?: string): Promise<Response> {
  if (process.env.NEXT_PUBLIC_MCP_ENABLED !== 'true') return failure(404)
  if (connectionId !== undefined && !/^[a-zA-Z0-9_-]+$/.test(connectionId)) return failure(404)
  const store = await cookies()
  const webToken = store.get(SERVER_ACCESS_TOKEN_COOKIE)?.value
  if (!webToken) return failure(401)
  if (connectionId !== undefined) {
    // Trust deployment configuration, never Host/X-Forwarded-Host supplied by the caller.
    const allowedOrigin = process.env.MCP_APP_ORIGIN
    const origin = request.headers.get('origin')
    const cookieToken = store.get(MCP_CSRF_COOKIE)?.value ?? ''
    const headerToken = request.headers.get('x-mcp-csrf') ?? ''
    if (!allowedOrigin || origin !== allowedOrigin || !/^[a-f0-9]{64}$/.test(cookieToken) ||
      !/^[a-f0-9]{64}$/.test(headerToken) || !timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))) return failure(403)
  }
  const upstreamBase = process.env.NEXT_PUBLIC_API_BASE_URL
  if (!upstreamBase) return failure(503)
  try {
    // Only web-session Bearer crosses this boundary. No cookies, MCP credentials, or redirect following.
    const upstream = await fetch(`${upstreamBase}/api/v1/me/mcp-connections${connectionId === undefined ? '' : `/${connectionId}`}`, {
      method: connectionId === undefined ? 'GET' : 'DELETE',
      headers: { Authorization: `Bearer ${webToken}`, Accept: 'application/json' },
      cache: 'no-store', redirect: 'manual',
    })
    if (upstream.status === 204) return new Response(null, { status: 204, headers: noStore })
    if (!upstream.ok) return failure(upstream.status >= 300 && upstream.status < 400 ? 502 : upstream.status)
    return NextResponse.json({ connections: mapMcpConnections(await upstream.json()) }, { headers: noStore })
  } catch {
    return failure(502)
  }
}
