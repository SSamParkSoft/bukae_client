import 'server-only'

import { cookies } from 'next/headers'
import type { CurrentUser } from '@/lib/services/auth'
import { ApiResponseError, fetchCurrentUserWithToken } from '@/lib/services/auth'
import { SERVER_ACCESS_TOKEN_COOKIE } from '@/lib/auth/sessionCookie'
import { captureAppError } from '@/lib/monitoring/sentry'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'

export async function getServerAccessToken(): Promise<string | null> {
  const cookieStore = await cookies()
  return cookieStore.get(SERVER_ACCESS_TOKEN_COOKIE)?.value ?? null
}

export async function getServerCurrentUser(): Promise<CurrentUser | null> {
  const accessToken = await getServerAccessToken()

  if (!accessToken) {
    return null
  }

  try {
    return await fetchCurrentUserWithToken(accessToken)
  } catch (error) {
    const traceId = createOperationalTraceId('auth-session')

    if (error instanceof ApiResponseError) {
      if (error.status >= 500) {
        captureAppError(error, {
          flow: 'auth',
          operation: 'get_server_current_user',
          errorKind: 'api_error',
          level: 'warning',
          tags: {
            endpoint_group: 'auth_session',
            feature: 'auth',
            check_point: 'auth_session',
            trace_id: traceId,
            status: error.status,
          },
          context: {
            endpoint_group: 'auth_session',
            feature: 'auth',
            check_point: 'auth_session',
            trace_id: traceId,
            status: error.status,
          },
        })
      }
      return null
    }

    captureAppError(error, {
      flow: 'auth',
      operation: 'get_server_current_user',
      errorKind: 'unexpected_error',
      tags: {
        endpoint_group: 'auth_session',
        feature: 'auth',
        check_point: 'auth_session',
        trace_id: traceId,
      },
      context: {
        endpoint_group: 'auth_session',
        feature: 'auth',
        check_point: 'auth_session',
        trace_id: traceId,
      },
    })
    throw error
  }
}
