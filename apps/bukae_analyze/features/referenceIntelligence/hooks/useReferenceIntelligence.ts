'use client'

import { useCallback, useEffect, useState } from 'react'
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
import { mapCommonReferenceResult, mapIndividualReferenceResult } from '@/lib/services/mappers/referenceIntelligenceMapper'
import type {
  CommonReferenceResultDto,
  CommonReferenceStatusResponseDto,
  IndividualReferenceResultDto,
  ReferenceHistoryResponseDto,
  ReferenceAnalysisStatusResponseDto,
  PromptPhase,
} from '@/lib/types/api/referenceIntelligence'
import type { ReferenceCategory } from '@/lib/types/domain/referenceIntelligence'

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

export function useReferenceIntelligence(referenceAnalysisId: string | null) {
  const [status, setStatus] = useState<ReferenceAnalysisStatusResponseDto | null>(null)
  const [result, setResult] = useState<IndividualReferenceResultDto | null>(null)
  const [error, setError] = useState<unknown>(null)

  const refresh = useCallback(async () => {
    if (!referenceAnalysisId) return null
    const next = await getReferenceAnalysis(referenceAnalysisId)
    setStatus(next)
    if (next.result) setResult(mapIndividualReferenceResult(next.result))
    return next
  }, [referenceAnalysisId])

  useEffect(() => {
    if (!referenceAnalysisId) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      try {
        const next = await getReferenceAnalysis(referenceAnalysisId)
        if (cancelled) return
        setStatus(next)
        if (next.result) setResult(mapIndividualReferenceResult(next.result))
        if (next.status !== 'COMPLETED' && next.status !== 'FAILED' && next.status !== 'EXPIRED') {
          timer = setTimeout(poll, POLL_INTERVAL_MS)
        }
      } catch (nextError) {
        if (!cancelled) setError(nextError)
      }
    }
    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [referenceAnalysisId])

  return { status, result, error, refresh }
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
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<ReferenceAnalysisStatusResponseDto | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = useCallback(async (request: {
    sourceUrl: string
    title: string
    categoryIds: string[]
    memo: string | null
  }) => {
    setIsSubmitting(true)
    setError(null)
    try {
      const response = await createReferenceAnalysis(request)
      setSubmitted(response)
      return response
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '레퍼런스 분석 요청에 실패했습니다.')
      return null
    } finally {
      setIsSubmitting(false)
    }
  }, [])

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
  const [history, setHistory] = useState<ReferenceHistoryResponseDto | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    void getReferenceHistory()
      .then((next) => {
        if (!cancelled) setHistory({ ...next, items: sortReferenceHistory(next.items) })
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
