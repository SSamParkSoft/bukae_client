// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

const mocks = vi.hoisted(() => ({
  createReferenceAnalysis: vi.fn(),
  getReferenceAnalysis: vi.fn(),
  getHistoryCommonAnalysis: vi.fn(),
  invalidateUserPlan: vi.fn(),
  refreshProjectHistoryAfterCreate: vi.fn(),
}))
const queryClient = new QueryClient()
const userId = '99999999-9999-4999-8999-999999999992'
vi.mock('@/lib/services/referenceIntelligence', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/services/referenceIntelligence')>()),
  createReferenceAnalysis: mocks.createReferenceAnalysis,
  getReferenceAnalysis: mocks.getReferenceAnalysis,
  getHistoryCommonAnalysis: mocks.getHistoryCommonAnalysis,
}))
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => queryClient,
}))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: userId } }) }))
vi.mock('@/lib/services/planQuery', () => ({ invalidateUserPlan: mocks.invalidateUserPlan }))
vi.mock('@/lib/services/historyQuery', () => ({ refreshProjectHistoryAfterCreate: mocks.refreshProjectHistoryAfterCreate }))

import commonCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import selectedReferencesCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { useCommonReferenceIntelligence, useReferenceIntelligence, useReferenceSubmission } from './useReferenceIntelligence'

afterEach(() => {
  cleanup()
  queryClient.clear()
  vi.restoreAllMocks()
  vi.useRealTimers()
  mocks.createReferenceAnalysis.mockReset()
  mocks.getReferenceAnalysis.mockReset()
  mocks.getHistoryCommonAnalysis.mockReset()
  mocks.invalidateUserPlan.mockReset()
  mocks.refreshProjectHistoryAfterCreate.mockReset()
})

describe('useReferenceIntelligence', () => {
  it('keeps polling when collected metadata first arrives and reaches the completed result', async () => {
    vi.useFakeTimers()
    const sourceMetadata = { schemaVersion: 'reference-source-metadata.v1', collectedAt: '2026-10-28T06:43:20Z', viewCount: 42, likeCount: 0 }
    const responses = [
      { ...basicResponse, status: 'METADATA_PENDING', durationSec: null, result: null },
      { ...basicResponse, status: 'ANALYZING', result: null, sourceMetadata },
      { ...basicResponse, sourceMetadata },
    ]
    // Exercise the transport validation boundary instead of returning already trusted fixtures.
    mocks.getReferenceAnalysis.mockImplementation(async () => ReferenceAnalysisStatusResponseSchema.parse(responses.shift()))
    const { result } = renderHook(() => useReferenceIntelligence(basicResponse.referenceAnalysisId))
    await act(async () => {})
    expect(result.current.status?.status).toBe('METADATA_PENDING')
    await act(async () => { await vi.advanceTimersByTimeAsync(2500) })
    expect(result.current.error).toBeNull()
    expect(result.current.status?.status).toBe('ANALYZING')
    await act(async () => { await vi.advanceTimersByTimeAsync(2500) })
    expect(result.current.error).toBeNull()
    expect(result.current.status?.status).toBe('COMPLETED')
    expect(result.current.result).toEqual(basicResponse.result)
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(mocks.getReferenceAnalysis).toHaveBeenCalledTimes(3)
  })

  it('refreshes cached history when a title arrives without resetting loaded pages or refreshing every poll', async () => {
    vi.useFakeTimers()
    const queryKey = ['project-history', userId, null, null, null, 'NEWEST']
    const history = { pages: [{ items: [] }, { items: [] }], pageParams: [0, 1] }
    queryClient.setQueryData(queryKey, history)
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const pending = { ...basicResponse, status: 'ANALYZING', result: null, title: null }
    mocks.getReferenceAnalysis
      .mockResolvedValueOnce(pending)
      .mockResolvedValue({ ...pending, title: '원본 캡션 첫 줄' })
    const { result } = renderHook(() => useReferenceIntelligence(basicResponse.referenceAnalysisId))
    await act(async () => {})
    expect(invalidate).not.toHaveBeenCalled()

    await act(async () => { await vi.advanceTimersByTimeAsync(2500) })
    expect(result.current.status?.title).toBe('원본 캡션 첫 줄')
    expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: ['project-history', userId] })
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryData(queryKey)).toEqual(history)

    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    await act(async () => { await result.current.refresh() })
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(mocks.refreshProjectHistoryAfterCreate).not.toHaveBeenCalled()

    mocks.getReferenceAnalysis.mockResolvedValue({ ...basicResponse, title: '사용자 수정 제목' })
    await act(async () => { await result.current.refresh() })
    expect(invalidate).toHaveBeenCalledTimes(2)
  })

  it('preserves missing-title behavior and refreshes after a manual title update', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    mocks.getReferenceAnalysis.mockResolvedValue({ ...basicResponse, title: null })
    const { result } = renderHook(() => useReferenceIntelligence(basicResponse.referenceAnalysisId))
    await waitFor(() => expect(result.current.status?.status).toBe('COMPLETED'))
    expect(invalidate).not.toHaveBeenCalled()

    mocks.getReferenceAnalysis.mockResolvedValue({ ...basicResponse, title: '직접 입력한 제목' })
    await act(async () => { await result.current.refresh() })
    expect(result.current.status?.title).toBe('직접 입력한 제목')
    expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: ['project-history', userId] })
  })

  it('invalidates stale history when the first status response already has a title', async () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    mocks.getReferenceAnalysis.mockResolvedValue({ ...basicResponse, title: '이미 확인된 원본 제목' })
    const { result } = renderHook(() => useReferenceIntelligence(basicResponse.referenceAnalysisId))
    await waitFor(() => expect(result.current.status?.title).toBe('이미 확인된 원본 제목'))
    expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: ['project-history', userId] })
  })

  it('loads a current v3 completed result with retained entitlement state', async () => {
    mocks.getReferenceAnalysis.mockResolvedValue(basicResponse)
    const { result } = renderHook(() => useReferenceIntelligence(basicResponse.referenceAnalysisId))
    await waitFor(() => expect(result.current.status?.status).toBe('COMPLETED'))
    expect(result.current.status?.promptAvailable).toBe(true)
    expect(result.current.status?.reportAvailable).toBe(false)
    await act(async () => {})
  })

  it('requests selected references for the active Common result while retaining legacy fallback support', async () => {
    mocks.getHistoryCommonAnalysis.mockResolvedValue({
      ...commonCompleted,
      selectedReferences: selectedReferencesCompleted.selectedReferences,
    })
    const { result } = renderHook(() => useCommonReferenceIntelligence(commonCompleted.commonAnalysisId))

    await waitFor(() => expect(result.current.status?.status).toBe('COMPLETED'))
    expect(mocks.getHistoryCommonAnalysis).toHaveBeenCalledWith(commonCompleted.commonAnalysisId, { includeSelectedReferences: true })
    expect(result.current.selectedReferences).toEqual(selectedReferencesCompleted.selectedReferences)
    await act(async () => {})
  })
})

describe('useReferenceSubmission', () => {
  it('starts the captured user history refresh after an accepted create', async () => {
    mocks.createReferenceAnalysis.mockResolvedValue(basicResponse)
    const { result } = renderHook(() => useReferenceSubmission())

    await act(async () => {
      await result.current.submit({ sourceUrl: 'https://youtube.com/shorts/example' })
    })

    expect(mocks.invalidateUserPlan).toHaveBeenCalledWith(queryClient)
    expect(mocks.refreshProjectHistoryAfterCreate).toHaveBeenCalledWith(queryClient, userId)
    expect(result.current.submitted).toBe(basicResponse)
  })
})
