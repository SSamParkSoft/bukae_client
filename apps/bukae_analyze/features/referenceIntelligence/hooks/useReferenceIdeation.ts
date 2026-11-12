'use client'

import { useCallback } from 'react'
import { getReferenceIdeation } from '@/lib/services/referenceIdeation'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import { useAuthStore } from '@/store/useAuthStore'
import { useIdeationReanalysis } from '../state/useReanalysis'
import { useResultPolling } from '../state/useResultPolling'

const IN_PROGRESS = new Set(['QUEUED', 'ANALYZING', 'PERSISTING'])
const inProgress = (status: ReferenceIdeation) => IN_PROGRESS.has(status.status)

export function useReferenceIdeation(id: string | null) {
  const owner = useAuthStore((state) => state.user?.id ?? null)
  const fetchResult = useCallback(() => getReferenceIdeation(id!), [id])
  const { status, error, refresh } = useResultPolling(owner && id ? `${owner}:${id}` : null, fetchResult, inProgress)
  const reanalysis = useIdeationReanalysis(status, id, owner)
  return {
    ...reanalysis,
    refresh,
    status,
    result: status?.result ?? null,
    error,
    isPolling: Boolean(id && owner && !error && (!status || IN_PROGRESS.has(status.status))),
  }
}
