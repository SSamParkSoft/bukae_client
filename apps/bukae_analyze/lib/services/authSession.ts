import type { CurrentUser } from './auth'
import { throwServiceResponseError } from './apiError'
import { useAuthStore } from '@/store/useAuthStore'

export interface AuthSessionMutationGuard {
  generation: number
  canRun: () => boolean
}

export type SyncServerAccessTokenOptions = AuthSessionMutationGuard
export type ClearServerAccessTokenOptions = AuthSessionMutationGuard

let authSessionMutationQueue: Promise<void> = Promise.resolve()

function enqueueAuthSessionMutation<T>(mutation: () => Promise<T>): Promise<T> {
  const run = authSessionMutationQueue.then(mutation, mutation)
  authSessionMutationQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

export function syncServerAccessToken(accessToken: string): Promise<CurrentUser>
export function syncServerAccessToken(
  accessToken: string,
  options: AuthSessionMutationGuard,
): Promise<CurrentUser | null>
export function syncServerAccessToken(
  accessToken: string,
  options?: SyncServerAccessTokenOptions,
): Promise<CurrentUser | null> {
  return enqueueAuthSessionMutation(async () => {
    if (options && (
      !options.canRun() ||
      useAuthStore.getState().sessionInvalidated ||
      useAuthStore.getState().sessionGeneration !== options.generation
    )) {
      return null
    }

    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken }),
    })

    await throwServiceResponseError(res, '서버 세션 동기화 실패')
    const { user } = await res.json() as { user: CurrentUser }
    return user
  })
}

export function clearServerAccessToken(): Promise<void>
export function clearServerAccessToken(
  options: AuthSessionMutationGuard,
): Promise<boolean>
export function clearServerAccessToken(
  options?: AuthSessionMutationGuard,
): Promise<void | boolean> {
  return enqueueAuthSessionMutation(async () => {
    if (options && (
      !options.canRun() ||
      useAuthStore.getState().sessionInvalidated ||
      useAuthStore.getState().sessionGeneration !== options.generation
    )) {
      return false
    }

    const res = await fetch('/api/auth/session', {
      method: 'DELETE',
    })

    await throwServiceResponseError(res, '서버 세션 정리 실패')
    return options ? true : undefined
  })
}
