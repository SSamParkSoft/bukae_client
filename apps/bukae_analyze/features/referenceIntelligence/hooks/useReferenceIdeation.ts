'use client'

import { useCallback, useEffect, useState } from 'react'
import { getReferenceIdeation } from '@/lib/services/referenceIdeation'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { useAuthStore } from '@/store/useAuthStore'

const IN_PROGRESS = new Set(['QUEUED', 'ANALYZING', 'PERSISTING'])

type State = {
  id: string | null
  owner: string | null
  status: ReferenceIdeation | null
  error: unknown
}

export function useReferenceIdeation(id: string | null) {
  const owner = useAuthStore((state) => state.user?.id ?? null)
  const [state, setState] = useState<State>({ id: null, owner: null, status: null, error: null })

  const updateEntitlements = useCallback((entitlement: Pick<ReferenceIdeation, 'referenceIdeationId' | 'promptUnlocked' | 'reportUnlocked'>) => {
    if (entitlement.referenceIdeationId !== id) return
    setState((current) => current.id === id && current.owner === owner && current.status
      ? { ...current, status: { ...current.status, promptUnlocked: entitlement.promptUnlocked, reportUnlocked: entitlement.reportUnlocked } }
      : current)
  }, [id, owner])

  useEffect(() => {
    if (!id || !owner) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      try {
        const status = await getReferenceIdeation(id)
        if (cancelled) return
        setState({ id, owner, status, error: null })
        if (IN_PROGRESS.has(status.status)) timer = setTimeout(poll, 2500)
      } catch (error) {
        if (!cancelled) setState({ id, owner, status: null, error })
      }
    }
    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [id, owner])

  const visible = state.id === id && state.owner === owner && owner ? state : null
  const status = visible?.status ?? null
  const error = visible?.error ?? null
  return {
    updateEntitlements,
    status,
    result: status?.result ?? null,
    error,
    isPolling: Boolean(id && owner && !error && (!status || IN_PROGRESS.has(status.status))),
  }
}
