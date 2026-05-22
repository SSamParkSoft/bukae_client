import { after, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { SERVER_ACCESS_TOKEN_COOKIE } from '@/lib/auth/sessionCookie'
import { captureAppError, classifyApiError } from '@/lib/monitoring/sentry'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'

const UPSTREAM_BASE = process.env.NEXT_PUBLIC_API_BASE_URL

function createCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }
}

function captureLogoutWarning(error: unknown, traceId: string) {
  captureAppError(error, {
    flow: 'auth',
    operation: 'upstream_logout',
    errorKind: classifyApiError(error),
    level: 'warning',
    tags: {
      endpoint_group: 'auth_logout',
      feature: 'auth',
      check_point: 'logout',
      trace_id: traceId,
      method: 'POST',
    },
    context: {
      endpoint_group: 'auth_logout',
      feature: 'auth',
      check_point: 'logout',
      trace_id: traceId,
      method: 'POST',
    },
  })
}

async function notifyUpstreamLogout(accessToken: string, traceId: string) {
  if (!UPSTREAM_BASE) {
    captureLogoutWarning(new Error('Logout API base URL is not configured'), traceId)
    return
  }

  const logoutUrl = `${UPSTREAM_BASE}/api/v1/auth/logout`

  await fetch(logoutUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch((error) => {
    captureLogoutWarning(error, traceId)
  })
}

export async function POST() {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(SERVER_ACCESS_TOKEN_COOKIE)?.value
  const traceId = createOperationalTraceId('auth-logout')

  if (accessToken) {
    after(() => notifyUpstreamLogout(accessToken, traceId))
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(SERVER_ACCESS_TOKEN_COOKIE, '', {
    ...createCookieOptions(),
    maxAge: 0,
  })
  return response
}
