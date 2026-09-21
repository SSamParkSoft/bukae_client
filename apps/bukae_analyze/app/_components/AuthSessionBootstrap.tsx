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

type BootstrapOutcome =
  | { kind: 'user'; user: CurrentUser }
  | { kind: 'clear' }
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
      state.sessionGeneration === task.generation
  }

  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store' })

    if (!res.ok) {
      if (res.status === 401) {
        try {
          if (!canRun()) return { kind: 'none' }
          const refreshed = await refreshToken()
          const user = await syncServerAccessToken(refreshed.accessToken, {
            generation: task.generation,
            canRun,
          })
          return user ? { kind: 'user', user } : { kind: 'none' }
        } catch {
          if (!canRun()) return { kind: 'none' }
          let clearResult: boolean | undefined
          try {
            clearResult = await clearServerAccessToken({
              generation: task.generation,
              canRun,
            })
          } catch {
            clearResult = undefined
          }
          return clearResult !== false ? { kind: 'clear' } : { kind: 'none' }
        }
      }
      return { kind: 'clear' }
    }

    const { user } = await res.json() as SessionPayload
    return { kind: 'user', user }
  } catch {
    return canRun() ? { kind: 'clear' } : { kind: 'none' }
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

  if (outcome.kind === 'user') {
    return state.syncUserIfCurrent(outcome.user, task.generation)
      ? outcome.user
      : null
  }

  if (outcome.kind === 'clear') {
    state.clearUserIfCurrent(task.generation)
  }
  return null
}

export function acquireAuthSessionBootstrap(): AuthSessionBootstrapLease {
  const generation = useAuthStore.getState().sessionGeneration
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
