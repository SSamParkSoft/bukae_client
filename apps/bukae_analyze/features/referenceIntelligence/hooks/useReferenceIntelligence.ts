'use client'

import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  createReferenceAnalysis,
  createReferenceCategory,
  deleteReferenceCategory,
  getHistoryCommonAnalysis,
  getReferenceAnalysis,
  getReferenceCategories,
  getReferenceHistory,
  updateReferenceCategory,
} from '@/lib/services/referenceIntelligence'
import { invalidateUserPlan } from '@/lib/services/planQuery'
import { refreshProjectHistoryAfterCreate } from '@/lib/services/historyQuery'
import { mapCommonReferenceResult, mapReferenceAnalysis } from '@/lib/services/mappers/referenceIntelligenceMapper'
import { useAuthStore } from '@/store/useAuthStore'
import type {
  CommonReferenceResultDto,
  CommonReferenceStatusResponseDto,
  CreateReferenceAnalysisRequestDto,
  ReferenceHistoryResponseDto,
  ReferenceAnalysisStatusResponseDto,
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
  const queryClient = useQueryClient()
  const userId = useAuthStore((auth) => auth.user?.id ?? null)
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
  const title = visibleState.status?.title

  useEffect(() => {
    if (!userId || !title?.trim()) return
    void queryClient.invalidateQueries({ queryKey: ['project-history', userId] })
  }, [queryClient, userId, referenceAnalysisId, title])

  return { status: visibleState.status, result: visibleState.result, error: visibleState.error, refresh }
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
        const next = await getHistoryCommonAnalysis(commonAnalysisId, { includeSelectedReferences: true })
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
    sourceIds: status?.sourceIds ?? [],
    previewSources: status?.thumbnailMosaic.map(({ sourceId, platform }) => ({ sourceId, platform })) ?? [],
    selectedReferences: status?.selectedReferences,
    error,
  }
}

export function useReferenceSubmission() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((auth) => auth.user?.id ?? null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<ReferenceAnalysisStatusResponseDto | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = useCallback(async (request: CreateReferenceAnalysisRequestDto) => {
    setIsSubmitting(true)
    setError(null)
    try {
      const response = await createReferenceAnalysis(request)
      setSubmitted(response)
      void invalidateUserPlan(queryClient)
      void refreshProjectHistoryAfterCreate(queryClient, userId)
      return response
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '레퍼런스 분석 요청에 실패했습니다.')
      return null
    } finally {
      setIsSubmitting(false)
    }
  }, [queryClient, userId])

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

  const renameCategory = useCallback(async (categoryId: string, name: string) => {
    const updated = await updateReferenceCategory(categoryId, name)
    setCategories((current) => current
      .map((category) => category.categoryId === categoryId ? updated : category)
      .sort((left, right) => left.name.localeCompare(right.name)))
    return updated
  }, [])

  const deleteCategory = useCallback(async (categoryId: string) => {
    await deleteReferenceCategory(categoryId)
    setCategories((current) => current.filter((category) => category.categoryId !== categoryId))
  }, [])

  return { categories, isLoading, error, createCategory, renameCategory, deleteCategory }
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

export function mapCommonResult(result: CommonReferenceResultDto) {
  return mapCommonReferenceResult(result)
}
