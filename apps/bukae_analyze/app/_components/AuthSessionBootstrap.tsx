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

export function AuthSessionBootstrap() {
  const pathname = usePathname()
  const taskRef = useRef<BootstrapTask | null>(null)

  useEffect(() => {
    if (pathname.startsWith('/oauth/')) {
      taskRef.current = null
      return
    }

    const generation = useAuthStore.getState().sessionGeneration
    let task = taskRef.current
    if (!task || task.generation !== generation) {
      task = { generation, activeConsumers: 0, promise: Promise.resolve({ kind: 'none' }) }
      task.promise = runBootstrapTask(task)
      taskRef.current = task
    }

    task.activeConsumers += 1
    let active = true
    void task.promise.then((outcome) => {
      if (!active) return
      const state = useAuthStore.getState()
      if (state.sessionInvalidated || state.sessionGeneration !== task.generation) return
      if (outcome.kind === 'user') {
        state.syncUserIfCurrent(outcome.user, task.generation)
      } else if (outcome.kind === 'clear') {
        state.clearUserIfCurrent(task.generation)
      }
    })

    return () => {
      active = false
      task.activeConsumers = Math.max(0, task.activeConsumers - 1)
    }
  }, [pathname])

  return null
}
