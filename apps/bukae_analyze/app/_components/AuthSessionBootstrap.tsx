'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { ServiceResponseError } from '@/lib/services/apiError'
import type { CurrentUser } from '@/lib/services/auth'
import { ApiResponseError, refreshToken } from '@/lib/services/auth'
import { clearServerAccessToken, syncServerAccessToken } from '@/lib/services/authSession'
import { useAuthStore } from '@/store/useAuthStore'

interface SessionPayload {
  user: CurrentUser
}

type BootstrapOutcome =
  | { kind: 'user'; user: CurrentUser }
  | { kind: 'clear' }
  | { kind: 'unavailable' }
  | { kind: 'none' }

interface BootstrapTask {
  generation: number
  activeConsumers: number
  promise: Promise<BootstrapOutcome>
}

export interface AuthSessionBootstrapLease {
  promise: Promise<CurrentUser | null>
  release: () => void
}

let pendingTask: BootstrapTask | null = null

async function runBootstrapTask(task: BootstrapTask): Promise<BootstrapOutcome> {
  const canRun = () => {
    const state = useAuthStore.getState()
    return task.activeConsumers > 0 &&
      !state.sessionInvalidated &&
      state.sessionBootstrapStatus === 'checking' &&
      state.sessionGeneration === task.generation
  }

  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store' })

    if (res.ok) {
      const { user } = await res.json() as SessionPayload
      return user?.id ? { kind: 'user', user } : { kind: 'unavailable' }
    }
    if (res.status !== 401) return { kind: 'unavailable' }
    if (!canRun()) return { kind: 'none' }

    const refreshed = await refreshToken()
    const user = await syncServerAccessToken(refreshed.accessToken, {
      generation: task.generation,
      canRun,
    })
    if (user?.id) return { kind: 'user', user }
    return canRun() ? { kind: 'unavailable' } : { kind: 'none' }
  } catch (error) {
    if (!canRun()) return { kind: 'none' }

    // Refresh can return 403 for an origin rejection even with valid credentials.
    const denied = (error instanceof ApiResponseError || error instanceof ServiceResponseError) &&
      error.status === 401
    if (!denied) return { kind: 'unavailable' }

    const cleared = await clearServerAccessToken({ generation: task.generation, canRun })
      .catch(() => undefined)
    return cleared === false ? { kind: 'none' } : { kind: 'clear' }
  }
}

function applyBootstrapOutcome(
  task: BootstrapTask,
  outcome: BootstrapOutcome,
): CurrentUser | null {
  const state = useAuthStore.getState()
  if (
    task.activeConsumers === 0 ||
    state.sessionInvalidated ||
    state.sessionGeneration !== task.generation
  ) {
    return null
  }

  // A foreground request can renew the same generation while bootstrap is pending.
  if (state.sessionBootstrapStatus === 'authenticated') return state.user

  if (outcome.kind === 'user') {
    return state.syncUserIfCurrent(outcome.user, task.generation)
      ? outcome.user
      : null
  }

  if (outcome.kind === 'clear') {
    state.clearUserIfCurrent(task.generation)
  }
  if (outcome.kind === 'unavailable') {
    useAuthStore.setState({ sessionBootstrapStatus: 'unavailable' })
  }
  return null
}

export function acquireAuthSessionBootstrap(): AuthSessionBootstrapLease {
  const { sessionGeneration: generation, sessionInvalidated } = useAuthStore.getState()
  let task = pendingTask

  if (!task || task.generation !== generation) {
    task = {
      generation,
      activeConsumers: 0,
      promise: Promise.resolve({ kind: 'none' }),
    }
    const createdTask = task
    createdTask.promise = runBootstrapTask(createdTask).finally(() => {
      if (pendingTask === createdTask) pendingTask = null
    })
    pendingTask = createdTask
    if (!sessionInvalidated) useAuthStore.setState({ sessionBootstrapStatus: 'checking' })
  }

  task.activeConsumers += 1
  let released = false
  const release = () => {
    if (released) return
    released = true
    task.activeConsumers = Math.max(0, task.activeConsumers - 1)
  }

  return {
    promise: task.promise.then((outcome) => (
      released ? null : applyBootstrapOutcome(task, outcome)
    )),
    release,
  }
}

export function AuthSessionBootstrap() {
  const pathname = usePathname()
  const leaseRef = useRef<AuthSessionBootstrapLease | null>(null)
  const completedGenerationRef = useRef<number | null>(null)

  useEffect(() => {
    if (pathname.startsWith('/oauth/')) {
      leaseRef.current?.release()
      leaseRef.current = null
      completedGenerationRef.current = null
      return
    }

    const generation = useAuthStore.getState().sessionGeneration
    if (completedGenerationRef.current === generation) return

    const lease = acquireAuthSessionBootstrap()
    leaseRef.current = lease
    let active = true
    void lease.promise.then(() => {
      if (active) completedGenerationRef.current = generation
    })

    return () => {
      active = false
      lease.release()
      if (leaseRef.current === lease) leaseRef.current = null
    }
  }, [pathname])

  return null
}
