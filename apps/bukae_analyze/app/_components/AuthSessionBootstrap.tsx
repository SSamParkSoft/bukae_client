'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import type { CurrentUser } from '@/lib/services/auth'
import { refreshToken } from '@/lib/services/auth'
import { clearServerAccessToken, syncServerAccessToken } from '@/lib/services/authSession'
import { useAuthStore } from '@/store/useAuthStore'

interface SessionPayload {
  user: CurrentUser
}

export function AuthSessionBootstrap() {
  const pathname = usePathname()
  const hasStartedRef = useRef(false)

  useEffect(() => {
    if (pathname.startsWith('/oauth/')) return
    if (hasStartedRef.current) return
    hasStartedRef.current = true

    let cancelled = false
    const capturedGeneration = useAuthStore.getState().sessionGeneration

    async function syncAuthSession() {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' })

        if (!res.ok) {
          if (res.status === 401) {
            // BFF 쿠키 만료 — refresh 시도
            try {
              const refreshed = await refreshToken()
              const user = await syncServerAccessToken(refreshed.accessToken, {
                generation: capturedGeneration,
                canRun: () => {
                  const state = useAuthStore.getState()
                  return !cancelled &&
                    !state.sessionInvalidated &&
                    state.sessionGeneration === capturedGeneration
                },
              })
              if (!cancelled && user) {
                useAuthStore.getState().syncUserIfCurrent(user, capturedGeneration)
              }
            } catch {
              if (!cancelled) {
                const state = useAuthStore.getState()
                if (!state.sessionInvalidated && state.sessionGeneration === capturedGeneration) {
                  let clearResult: boolean | undefined
                  try {
                    clearResult = await clearServerAccessToken({
                      generation: capturedGeneration,
                      canRun: () => {
                        const currentState = useAuthStore.getState()
                        return !cancelled &&
                          !currentState.sessionInvalidated &&
                          currentState.sessionGeneration === capturedGeneration
                      },
                    })
                  } catch {
                    clearResult = undefined
                  }
                  if (clearResult !== false) {
                    state.clearUserIfCurrent(capturedGeneration)
                  }
                }
              }
            }
          } else {
            if (!cancelled) {
              useAuthStore.getState().clearUserIfCurrent(capturedGeneration)
            }
          }
          return
        }

        const { user } = await res.json() as SessionPayload
        if (cancelled) return
        useAuthStore.getState().syncUserIfCurrent(user, capturedGeneration)
      } catch {
        if (cancelled) return
        useAuthStore.getState().clearUserIfCurrent(capturedGeneration)
      }
    }

    void syncAuthSession()

    return () => {
      cancelled = true
    }
  }, [pathname])

  return null
}
