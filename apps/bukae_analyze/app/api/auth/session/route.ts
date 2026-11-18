import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { SERVER_ACCESS_TOKEN_COOKIE } from '@/lib/auth/sessionCookie'
import { captureAppError, classifyApiError, getErrorStatus } from '@/lib/monitoring/sentry'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { ApiResponseError, fetchCurrentUserWithToken } from '@/lib/services/auth'

function createCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  }
}

function isExpectedAuthFailure(error: unknown): boolean {
  return (
    error instanceof ApiResponseError &&
    (error.status === 401 || error.status === 403)
  )
}

function clearServerAccessTokenCookie(response: NextResponse) {
  response.cookies.set(SERVER_ACCESS_TOKEN_COOKIE, '', {
    ...createCookieOptions(),
    maxAge: 0,
  })
  return response
}

function createAuthFailureResponse(message: string) {
  return clearServerAccessTokenCookie(
    NextResponse.json(
      { message },
      {
        status: 401,
        headers: { 'cache-control': 'no-store' },
      }
    )
  )
}

function createAuthUnavailableResponse() {
  // The bootstrap only refreshes after a confirmed credential failure (401).
  return NextResponse.json(
    { message: '사용자 정보를 불러오지 못했습니다.' },
    { status: 503, headers: { 'cache-control': 'no-store' } },
  )
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const accessToken =
    body && typeof body === 'object' && 'accessToken' in body
      ? body.accessToken
      : null

  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    return NextResponse.json(
      { message: '유효한 accessToken이 필요합니다.' },
      { status: 400 }
    )
  }

  try {
    const user = await fetchCurrentUserWithToken(accessToken)
    const response = NextResponse.json({ ok: true, user })
    response.cookies.set(SERVER_ACCESS_TOKEN_COOKIE, accessToken, createCookieOptions())
    return response
  } catch (error) {
    if (isExpectedAuthFailure(error)) {
      return createAuthFailureResponse('사용자 정보를 불러오지 못했습니다.')
    }

    const traceId = createOperationalTraceId('auth-session-sync')
    captureAppError(error, {
      flow: 'auth',
      operation: 'sync_server_session',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'auth_session',
        feature: 'auth',
        check_point: 'auth_session_sync',
        trace_id: traceId,
        method: 'POST',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'auth_session',
        feature: 'auth',
        check_point: 'auth_session_sync',
        trace_id: traceId,
        method: 'POST',
        status: getErrorStatus(error) ?? null,
      },
    })
    return createAuthUnavailableResponse()
  }
}

export async function GET() {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(SERVER_ACCESS_TOKEN_COOKIE)?.value ?? null

  if (!accessToken) {
    return NextResponse.json(
      { message: '인증 토큰이 없습니다.' },
      { status: 401 }
    )
  }

  try {
    const user = await fetchCurrentUserWithToken(accessToken)
    return NextResponse.json(
      { user },
      { headers: { 'cache-control': 'no-store' } }
    )
  } catch (error) {
    if (isExpectedAuthFailure(error)) {
      return createAuthFailureResponse('사용자 정보를 불러오지 못했습니다.')
    }

    const traceId = createOperationalTraceId('auth-session-fetch')
    captureAppError(error, {
      flow: 'auth',
      operation: 'fetch_server_session',
      errorKind: classifyApiError(error),
      tags: {
        endpoint_group: 'auth_session',
        feature: 'auth',
        check_point: 'auth_session_fetch',
        trace_id: traceId,
        method: 'GET',
        status: getErrorStatus(error),
      },
      context: {
        endpoint_group: 'auth_session',
        feature: 'auth',
        check_point: 'auth_session_fetch',
        trace_id: traceId,
        method: 'GET',
        status: getErrorStatus(error) ?? null,
      },
    })
    return createAuthUnavailableResponse()
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true })
  return clearServerAccessTokenCookie(response)
}
