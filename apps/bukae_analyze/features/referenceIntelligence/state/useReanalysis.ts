'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { canReanalyzeFailure } from '@/lib/errors/referenceFailure'
import { createReferenceAnalysis } from '@/lib/services/referenceIntelligence'
import { createReferenceIdeation } from '@/lib/services/referenceIdeation'
import { refreshProjectHistoryAfterCreate } from '@/lib/services/historyQuery'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'

/** One intention keeps both key and payload, including after an indeterminate transport failure. */
export function useReanalysisAction<T>(
  identity: string | null,
  request: T | null,
  create: (request: T, key: string) => Promise<string>,
  accepted: () => void,
) {
  const snapshot = useRef<{ identity: string; key: string; request: T } | null>(null)
  const active = useRef(false)
  const generation = useRef(0)
  const [state, setState] = useState<{ identity: string | null; pending: boolean; error: unknown }>({ identity, pending: false, error: null })

  useEffect(() => {
    generation.current += 1
    snapshot.current = null
    active.current = false
    return () => { generation.current += 1 }
  }, [identity])

  const reanalyze = useCallback(async () => {
    if (!identity || !request || active.current) return null
    const attempt = generation.current
    if (snapshot.current?.identity !== identity) {
      // Clone once: a later detail refresh must not change a request attached to this key.
      snapshot.current = { identity, key: crypto.randomUUID(), request: structuredClone(request) }
    }
    const current = snapshot.current
    active.current = true
    setState({ identity, pending: true, error: null })
    let acceptedId = false
    try {
      const id = await create(current.request, current.key)
      if (generation.current !== attempt) return null
      acceptedId = true
      accepted()
      return id
    } catch (error) {
      if (generation.current === attempt) setState({ identity, pending: false, error })
      return null
    } finally {
      if (generation.current === attempt && !acceptedId) {
        active.current = false
        setState((previous) => ({ ...previous, pending: false }))
      }
    }
  }, [identity, request, create, accepted])

  return {
    canReanalyze: Boolean(identity && request !== null),
    isReanalyzing: state.identity === identity && state.pending,
    actionError: state.identity === identity ? state.error : null,
    reanalyze,
  }
}

const createAnalysis = async (request: { sourceUrl: string; title: string | null; memo: string | null; categoryIds: string[] }, key: string) =>
  (await createReferenceAnalysis(request, key)).referenceAnalysisId
const createIdeation = async (request: { sources: { sourceId: string; referenceAnalysisId: string }[] }, key: string) =>
  (await createReferenceIdeation(request, key)).referenceIdeationId

export function isReanalysisSourceUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export function useReferenceReanalysis(status: ReferenceAnalysis | null, identity: string | null, owner: string | null) {
  const queryClient = useQueryClient()
  const accepted = useCallback(() => {
    void invalidateUserPlan(queryClient)
    void refreshProjectHistoryAfterCreate(queryClient, owner)
  }, [queryClient, owner])
  const request = status && canReanalyzeFailure(status.status, status.failure) && status.categoryIds !== undefined && isReanalysisSourceUrl(status.sourceUrl)
    ? { sourceUrl: status.sourceUrl, title: status.title, memo: status.memo, categoryIds: [...status.categoryIds] }
    : null
  return useReanalysisAction(owner && identity ? `${owner}:${identity}` : null, request, createAnalysis, accepted)
}

export function useIdeationReanalysis(status: ReferenceIdeation | null, identity: string | null, owner: string | null) {
  const queryClient = useQueryClient()
  const accepted = useCallback(() => {
    void invalidateUserPlan(queryClient)
    void refreshProjectHistoryAfterCreate(queryClient, owner)
  }, [queryClient, owner])
  const sources = status?.sources
  const request = status && canReanalyzeFailure(status.status, status.failure) && sources?.length === 2 && sources.every((source) => source.sourceId && source.referenceAnalysisId)
    ? { sources: sources.map(({ sourceId, referenceAnalysisId }) => ({ sourceId, referenceAnalysisId })) }
    : null
  return useReanalysisAction(owner && identity ? `${owner}:${identity}` : null, request, createIdeation, accepted)
}
