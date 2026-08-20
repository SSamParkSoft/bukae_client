'use client'

import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  createCommonReferenceAnalysis,
  createReferenceAnalysis,
  createReferenceCategory,
  createReferencePrompt,
  getHistoryCommonAnalysis,
  getCommonReferenceAnalysis,
  getReferenceAnalysis,
  getReferenceCategories,
  getReferenceHistory,
} from '@/lib/services/referenceIntelligence'
import { invalidateCreditCaches } from '@/lib/services/creditQuery'
import { mapCommonReferenceResult, mapReferenceAnalysis } from '@/lib/services/mappers/referenceIntelligenceMapper'
import type {
  CommonReferenceResultDto,
  CommonReferenceStatusResponseDto,
  CreateReferenceAnalysisRequestDto,
  ReferenceHistoryResponseDto,
  ReferenceAnalysisStatusResponseDto,
  ReferenceArtifactUnlockResponseDto,
  PromptPhase,
} from '@/lib/types/api/referenceIntelligence'
import { toReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'
import type { ReferenceAnalysis, ReferenceAnalysisResult, ReferenceCategory, ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'

const POLL_INTERVAL_MS = 2500
const REFERENCE_IN_PROGRESS_STATUSES = new Set([
  'QUEUED',
  'METADATA_PENDING',
  'ANALYZING',
  'PERSISTING',
])
const COMMON_IN_PROGRESS_STATUSES = new Set(['QUEUED', 'ANALYZING', 'PERSISTING'])

function sortReferenceHistory<T extends { status: string; createdAt: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => {
    const leftInProgress = REFERENCE_IN_PROGRESS_STATUSES.has(left.status)
    const rightInProgress = REFERENCE_IN_PROGRESS_STATUSES.has(right.status)
    if (leftInProgress !== rightInProgress) return leftInProgress ? -1 : 1

    return Date.parse(right.createdAt) - Date.parse(left.createdAt)
  })
}

type ReferenceIntelligenceState = {
  referenceAnalysisId: string | null
  status: ReferenceAnalysis | null
  result: ReferenceAnalysisResult | null
  error: unknown
}

function createEmptyReferenceIntelligenceState(referenceAnalysisId: string | null): ReferenceIntelligenceState {
  return { referenceAnalysisId, status: null, result: null, error: null }
}

export function useReferenceIntelligence(referenceAnalysisId: string | null) {
  const [state, setState] = useState<ReferenceIntelligenceState>(() => createEmptyReferenceIntelligenceState(referenceAnalysisId))

  const refresh = useCallback(async () => {
    if (!referenceAnalysisId) return null
    const next = await getReferenceAnalysis(referenceAnalysisId)
    const mapped = mapReferenceAnalysis(next)
    setState((current) => current.referenceAnalysisId === referenceAnalysisId
      ? { ...current, status: mapped, result: mapped.result, error: null }
      : { referenceAnalysisId, status: mapped, result: mapped.result, error: null })
    return mapped
  }, [referenceAnalysisId])

  const updateEntitlements = useCallback((entitlement: ReferenceArtifactUnlockResponseDto) => {
    setState((current) => {
      if (current.referenceAnalysisId !== entitlement.referenceAnalysisId || !current.status) return current
      return {
        ...current,
        status: {
          ...current.status,
          promptUnlocked: entitlement.promptUnlocked,
          reportUnlocked: entitlement.reportUnlocked,
        },
      }
    })
  }, [])

  useEffect(() => {
    if (!referenceAnalysisId) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      try {
        const next = await getReferenceAnalysis(referenceAnalysisId)
        if (cancelled) return
        const mapped = mapReferenceAnalysis(next)
        setState((current) => current.referenceAnalysisId === referenceAnalysisId
          ? { ...current, status: mapped, result: mapped.result, error: null }
          : { referenceAnalysisId, status: mapped, result: mapped.result, error: null })
        if (next.status !== 'COMPLETED' && next.status !== 'FAILED' && next.status !== 'EXPIRED') {
          timer = setTimeout(poll, POLL_INTERVAL_MS)
        }
      } catch (nextError) {
        if (!cancelled) {
          setState((current) => current.referenceAnalysisId === referenceAnalysisId
            ? { ...current, error: nextError }
            : { referenceAnalysisId, status: null, result: null, error: nextError })
        }
      }
    }
    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [referenceAnalysisId])

  const visibleState = state.referenceAnalysisId === referenceAnalysisId
    ? state
    : createEmptyReferenceIntelligenceState(referenceAnalysisId)

  return { status: visibleState.status, result: visibleState.result, error: visibleState.error, refresh, updateEntitlements }
}

export function useCommonReferenceIntelligence(commonAnalysisId: string | null) {
  const [status, setStatus] = useState<CommonReferenceStatusResponseDto | null>(null)
  const [result, setResult] = useState<CommonReferenceResultDto | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    if (!commonAnalysisId) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const poll = async () => {
      try {
        const next = await getHistoryCommonAnalysis(commonAnalysisId)
        if (cancelled) return
        setStatus(next)
        if (next.result) setResult(mapCommonReferenceResult(next.result))
        if (COMMON_IN_PROGRESS_STATUSES.has(next.status)) timer = setTimeout(poll, POLL_INTERVAL_MS)
      } catch (nextError) {
        if (!cancelled) setError(nextError)
      }
    }

    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [commonAnalysisId])

  return {
    status,
    result,
    thumbnailMosaic: status?.thumbnailMosaic ?? [],
    error,
  }
}

export function useReferenceSubmission() {
  const queryClient = useQueryClient()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<ReferenceAnalysisStatusResponseDto | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = useCallback(async (request: CreateReferenceAnalysisRequestDto) => {
    setIsSubmitting(true)
    setError(null)
    try {
      const response = await createReferenceAnalysis(request)
      setSubmitted(response)
      void invalidateCreditCaches(queryClient)
      return response
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '레퍼런스 분석 요청에 실패했습니다.')
      return null
    } finally {
      setIsSubmitting(false)
    }
  }, [queryClient])

  return { isSubmitting, submitted, error, submit }
}

export function useReferenceCategories() {
  const [categories, setCategories] = useState<ReferenceCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    void getReferenceCategories()
      .then((next) => {
        if (!cancelled) setCategories(next)
      })
      .catch((nextError) => {
        if (!cancelled) setError(nextError)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const createCategory = useCallback(async (name: string) => {
    const created = await createReferenceCategory(name)
    setCategories((current) => current.some((category) => category.categoryId === created.categoryId)
      ? current
      : [...current, created].sort((left, right) => left.name.localeCompare(right.name)))
    return created
  }, [])

  return { categories, isLoading, error, createCategory }
}

export function useReferenceHistory() {
  const [history, setHistory] = useState<Omit<ReferenceHistoryResponseDto, 'items'> & { items: ReferenceHistoryItem[] } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    void getReferenceHistory()
      .then((next) => {
        if (!cancelled) setHistory({ ...next, items: sortReferenceHistory(next.items.map(toReferenceHistoryItem)) })
      })
      .catch((nextError) => {
        if (!cancelled) setError(nextError)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  return { history, isLoading, error }
}

export async function requestReferencePrompt(sourceType: 'INDIVIDUAL' | 'COMMON', sourceId: string, phase: PromptPhase) {
  return createReferencePrompt({ sourceType, sourceId, phase, questionNumber: 1 })
}

export async function requestCommonReference(sourceIds: string[], title: string | null) {
  return getCommonReferenceAnalysis(await createCommonReferenceAnalysis({ sourceIds, title }).then((response) => response.commonAnalysisId))
}

export function mapCommonResult(result: CommonReferenceResultDto) {
  return mapCommonReferenceResult(result)
}
