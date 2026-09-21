'use client'

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'
import {
  acquireAuthSessionBootstrap,
  type AuthSessionBootstrapLease,
} from './AuthSessionBootstrap'

interface LandingEntry {
  enter: () => Promise<void>
  isPending: boolean
}

const LandingEntryContext = createContext<LandingEntry | null>(null)

export function useLandingEntry(): LandingEntry {
  const entry = useContext(LandingEntryContext)
  if (!entry) throw new Error('useLandingEntry must be used inside HomeAudience')
  return entry
}

export function HomeAudience({
  initialUser,
  landing,
  children,
}: {
  initialUser: CurrentUser | null
  landing: ReactNode
  children: ReactNode
}) {
  const pathname = usePathname()
  const [entryApproved, setEntryApproved] = useState(initialUser !== null)

  if (pathname !== '/') return children

  return (
    <RootHomeAudience
      initialUser={initialUser}
      landing={landing}
      entryApproved={entryApproved}
      setEntryApproved={setEntryApproved}
    >
      {children}
    </RootHomeAudience>
  )
}

function RootHomeAudience({
  initialUser,
  landing,
  entryApproved,
  setEntryApproved,
  children,
}: {
  initialUser: CurrentUser | null
  landing: ReactNode
  entryApproved: boolean
  setEntryApproved: (approved: boolean) => void
  children: ReactNode
}) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const sessionInvalidated = useAuthStore((state) => state.sessionInvalidated)
  const [pendingAttempt, setPendingAttempt] = useState<number | null>(null)
  const entryAttemptRef = useRef(0)
  const mountedRef = useRef(true)
  const activeLeaseRef = useRef<AuthSessionBootstrapLease | null>(null)
  const isPending = pendingAttempt !== null

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      activeLeaseRef.current?.release()
      activeLeaseRef.current = null
      entryAttemptRef.current += 1
    }
  }, [])

  const enter = useCallback(async () => {
    if (isPending || activeLeaseRef.current) return
    const initialState = useAuthStore.getState()
    if (initialState.sessionInvalidated) {
      router.push('/login')
      return
    }

    const attempt = ++entryAttemptRef.current
    const generation = initialState.sessionGeneration
    setPendingAttempt(attempt)
    const lease = acquireAuthSessionBootstrap()
    activeLeaseRef.current = lease
    try {
      const recoveredUser = await lease.promise
      if (!mountedRef.current || entryAttemptRef.current !== attempt) return

      const currentState = useAuthStore.getState()
      if (currentState.sessionGeneration !== generation) {
        if (!currentState.sessionInvalidated && currentState.user) {
          setEntryApproved(true)
        } else if (currentState.sessionInvalidated) {
          router.push('/login')
        }
        return
      }

      if (recoveredUser) {
        setEntryApproved(true)
      } else {
        router.push('/login')
      }
    } finally {
      lease.release()
      if (activeLeaseRef.current === lease) activeLeaseRef.current = null
      if (mountedRef.current) {
        setPendingAttempt((current) => current === attempt ? null : current)
      }
    }
  }, [isPending, router, setEntryApproved])

  const landingEntry = useMemo(() => ({ enter, isPending }), [enter, isPending])

  const resolvedUser = sessionInvalidated ? null : user ?? initialUser
  if (entryApproved && resolvedUser) return children

  return (
    <LandingEntryContext.Provider value={landingEntry}>
      {landing}
    </LandingEntryContext.Provider>
  )
}
