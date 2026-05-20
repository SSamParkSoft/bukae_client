'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { refreshToken } from '@/lib/services/auth'
import { clearServerAccessToken, syncServerAccessToken } from '@/lib/services/authSession'
import { useAuthStore } from '@/store/useAuthStore'

function OAuthFinalizeHandler() {
  const router = useRouter()
  const setUser = useAuthStore((s) => s.setUser)
  const hasStartedRef = useRef(false)

  useEffect(() => {
    if (hasStartedRef.current) return
    hasStartedRef.current = true

    let cancelled = false

    async function finalizeOAuth() {
      try {
        const refreshed = await refreshToken()
        const user = await syncServerAccessToken(refreshed.accessToken)

        if (cancelled) return
        setUser(user)
        router.replace('/')
      } catch (error) {
        if (cancelled) return
        const traceId = createOperationalTraceId('oauth-finalize')
        reportOperationalError(error, {
          eventName: 'auth_finalize_failed',
          appErrorContext: 'oauth_finalize',
          feature: 'auth',
          checkPoint: 'oauth_finalize',
          traceId,
          opsProperties: {
            source: 'oauth_finalize',
            endpointGroup: 'auth',
          },
          sentry: {
            flow: 'oauth_callback',
            operation: 'finalize_oauth',
            tags: {
              endpoint_group: 'auth',
            },
            context: {
              endpoint_group: 'auth',
            },
          },
        })
        clearServerAccessToken().catch((clearError) => {
          reportOperationalError(clearError, {
            eventName: 'auth_finalize_failed',
            appErrorContext: 'oauth_finalize',
            feature: 'auth',
            checkPoint: 'oauth_clear_server_access_token',
            traceId,
            opsProperties: {
              source: 'oauth_finalize_cleanup',
              endpointGroup: 'auth',
            },
            sentry: {
              flow: 'oauth_callback',
              operation: 'clear_server_access_token',
              tags: {
                endpoint_group: 'auth',
              },
            },
          })
        })
        useAuthStore.getState().clearUser()
        router.replace('/login')
      }
    }

    void finalizeOAuth()

    return () => {
      cancelled = true
    }
  }, [router, setUser])

  return (
    <main className="relative min-h-dvh">
      <AnalysisLoadingOverlay
        visible
        label="로그인 처리 중..."
        stageLabel="계정 정보를 확인하고 있습니다."
      />
    </main>
  )
}

export default function OAuthFinalizePage() {
  return <OAuthFinalizeHandler />
}
