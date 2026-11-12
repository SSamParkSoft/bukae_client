'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { AnalysisLoadingOverlay } from '@/components/loading/AnalysisLoadingOverlay'
import { reportOperationalError } from '@/lib/monitoring/clientOperationalReporter'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'
import { ApiResponseError, refreshToken } from '@/lib/services/auth'
import { clearServerAccessToken, syncServerAccessToken } from '@/lib/services/authSession'
import { useAuthStore } from '@/store/useAuthStore'
import { clearHomeEntranceSeen } from '@/lib/storage/homeEntranceStorage'

function isExpectedAuthFailure(error: unknown): boolean {
  return (
    error instanceof ApiResponseError &&
    (error.status === 401 || error.status === 403)
  )
}

type FinalizeOutcome =
  | { kind: 'success'; user: NonNullable<Awaited<ReturnType<typeof syncServerAccessToken>>> }
  | { kind: 'failure'; error: unknown }
  | { kind: 'cancelled' }

interface FinalizeTask {
  generation: number
  activeConsumers: number
  promise: Promise<FinalizeOutcome>
}

async function runFinalizeTask(task: FinalizeTask): Promise<FinalizeOutcome> {
  try {
    const refreshed = await refreshToken()
    const user = await syncServerAccessToken(refreshed.accessToken, {
      generation: task.generation,
      canRun: () => {
        const state = useAuthStore.getState()
        return task.activeConsumers > 0 && state.sessionGeneration === task.generation
      },
    })
    return user ? { kind: 'success', user } : { kind: 'cancelled' }
  } catch (error) {
    return { kind: 'failure', error }
  }
}

export function OAuthFinalizeClient() {
  const router = useRouter()
  const setUser = useAuthStore((s) => s.setUser)
  const taskRef = useRef<FinalizeTask | null>(null)

  useEffect(() => {
    let task = taskRef.current
    if (!task) {
      task = {
        generation: useAuthStore.getState().sessionGeneration,
        activeConsumers: 0,
        promise: Promise.resolve({ kind: 'failure', error: new Error('OAuth finalize task was not initialized') }),
      }
      task.promise = runFinalizeTask(task)
      taskRef.current = task
    }

    task.activeConsumers += 1
    let active = true
    const canApply = () => {
      const state = useAuthStore.getState()
      return active &&
        task.activeConsumers > 0 &&
        state.sessionGeneration === task.generation
    }

    void task.promise.then((outcome) => {
      if (!canApply()) return

      if (outcome.kind === 'success') {
        const user = outcome.user
        setUser(user)
        clearHomeEntranceSeen()
        router.replace('/')
        return
      }

      if (outcome.kind === 'cancelled') return

      const traceId = createOperationalTraceId('oauth-finalize')
      const shouldCapture = !isExpectedAuthFailure(outcome.error)

      reportOperationalError(outcome.error, {
        eventName: 'auth_finalize_failed',
        appErrorContext: 'oauth_finalize',
        feature: 'auth',
        checkPoint: 'oauth_finalize',
        traceId,
        opsProperties: {
          source: 'oauth_finalize',
          endpointGroup: 'auth',
        },
        sentry: shouldCapture
          ? {
              flow: 'oauth_callback',
              operation: 'finalize_oauth',
              tags: {
                endpoint_group: 'auth',
              },
              context: {
                endpoint_group: 'auth',
              },
            }
          : undefined,
      })
      void clearServerAccessToken({
        generation: task.generation,
        canRun: canApply,
      }).then((clearResult) => {
        if (!canApply() || clearResult === false) return
        useAuthStore.getState().clearUser()
        router.replace('/login?notice=auth-failed')
      }).catch((clearError) => {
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
        if (!canApply()) return
        useAuthStore.getState().clearUser()
        router.replace('/login?notice=auth-failed')
      })
    })

    return () => {
      active = false
      task.activeConsumers = Math.max(0, task.activeConsumers - 1)
    }
  }, [router, setUser])

  return (
    <AnalysisLoadingOverlay
      visible
      label="방문해주셔서 감사합니다."
      stageLabel="계정 정보를 확인하고 있습니다."
      visual="logo"
      fadeDuration={0.28}
      messageFadeDuration={0.22}
    />
  )
}
