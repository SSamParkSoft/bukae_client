import { useAuthStore } from '@/store/useAuthStore'
import { ApiResponseError, refreshToken } from './auth'
import { syncServerAccessToken, clearServerAccessToken } from './authSession'
import { apiFetchViaProxy } from './apiFetchCore'
import type { ApiFetcher } from './apiFetchCore'

interface RefreshAttempt {
  generation: number
  promise: Promise<void>
}

let _refreshingAttempt: RefreshAttempt | null = null

function refreshAndSync(): RefreshAttempt {
  const capturedGeneration = useAuthStore.getState().sessionGeneration
  if (_refreshingAttempt?.generation === capturedGeneration) return _refreshingAttempt

  const promise = (async () => {
    const refreshed = await refreshToken()
    const user = await syncServerAccessToken(refreshed.accessToken, {
      generation: capturedGeneration,
      canRun: () => {
        const state = useAuthStore.getState()
        return !state.sessionInvalidated && state.sessionGeneration === capturedGeneration
      },
    })
    if (user) useAuthStore.getState().syncUserIfCurrent(user, capturedGeneration)
  })()
  const attempt = { generation: capturedGeneration, promise }
  _refreshingAttempt = attempt
  void promise.then(
    () => {
      if (_refreshingAttempt === attempt) _refreshingAttempt = null
    },
    () => {
      if (_refreshingAttempt === attempt) _refreshingAttempt = null
    },
  )
  return attempt
}

function isAuthError(error: unknown): boolean {
  return (
    error instanceof ApiResponseError &&
    (error.status === 401 || error.status === 403)
  )
}

function redirectToLoginAfterAuthFailure(): void {
  if (typeof window === 'undefined') return
  if (window.location.pathname === '/login') return

  window.location.assign('/login?notice=session-expired')
}

export const apiFetch: ApiFetcher = async (
  url: string,
  options: RequestInit = {}
) => {
  const res = await apiFetchViaProxy(url, options)

  if (res.status !== 401) return res

  const refreshAttempt = refreshAndSync()
  try {
    await refreshAttempt.promise
    const retryRes = await apiFetchViaProxy(url, options)
    if (retryRes.status === 401) {
      throw new ApiResponseError(
        '인증이 만료되었습니다. 다시 로그인해주세요',
        retryRes.status
      )
    }
    return retryRes
  } catch (err) {
    if (isAuthError(err)) {
      const state = useAuthStore.getState()
      if (!state.sessionInvalidated && state.sessionGeneration === refreshAttempt.generation) {
        let clearResult: boolean | undefined
        try {
          clearResult = await clearServerAccessToken({
            generation: refreshAttempt.generation,
            canRun: () => {
              const currentState = useAuthStore.getState()
              return !currentState.sessionInvalidated &&
                currentState.sessionGeneration === refreshAttempt.generation
            },
          })
        } catch {
          clearResult = undefined
        }
        if (clearResult !== false) {
          const invalidated = state.clearUserIfCurrent(refreshAttempt.generation)
          if (invalidated) redirectToLoginAfterAuthFailure()
        }
      }
    }
    throw err
  }
}
