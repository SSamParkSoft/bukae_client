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
import type { ReferenceAnalysis, ReferenceCategory, ReferenceHistoryItem } from '@/lib/types/domain/referenceIntelligence'

import { useReferenceReanalysis } from '../state/useReanalysis'
import { useResultPolling } from '../state/useResultPolling'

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

const referenceInProgress = (status: ReferenceAnalysis) => REFERENCE_IN_PROGRESS_STATUSES.has(status.status)
const commonInProgress = (status: CommonReferenceStatusResponseDto) => COMMON_IN_PROGRESS_STATUSES.has(status.status)

export function useReferenceIntelligence(referenceAnalysisId: string | null) {
  const queryClient = useQueryClient()
  const userId = useAuthStore((auth) => auth.user?.id ?? null)
  const fetchResult = useCallback(async () => mapReferenceAnalysis(await getReferenceAnalysis(referenceAnalysisId!)), [referenceAnalysisId])
  const { status, error, refresh } = useResultPolling(userId && referenceAnalysisId ? `${userId}:${referenceAnalysisId}` : null, fetchResult, referenceInProgress)
  const title = status?.title

  useEffect(() => {
    if (!userId || !title?.trim()) return
    void queryClient.invalidateQueries({ queryKey: ['project-history', userId] })
  }, [queryClient, userId, referenceAnalysisId, title])

  const reanalysis = useReferenceReanalysis(status, referenceAnalysisId, userId)
  return { status, result: status?.result ?? null, error, refresh, ...reanalysis }
}

export function useCommonReferenceIntelligence(commonAnalysisId: string | null) {
  const owner = useAuthStore((auth) => auth.user?.id ?? null)
  const fetchResult = useCallback(() => getHistoryCommonAnalysis(commonAnalysisId!, { includeSelectedReferences: true }), [commonAnalysisId])
  const { status, error, refresh } = useResultPolling(owner && commonAnalysisId ? `${owner}:${commonAnalysisId}` : null, fetchResult, commonInProgress)
  return {
    status,
    result: status?.result ? mapCommonReferenceResult(status.result) : null,
    sourceIds: status?.sourceIds ?? [],
    previewSources: status?.thumbnailMosaic.map(({ sourceId, platform }) => ({ sourceId, platform })) ?? [],
    selectedReferences: status?.selectedReferences,
    error,
    refresh,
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
