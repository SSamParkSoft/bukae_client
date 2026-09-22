// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

const mocks = vi.hoisted(() => ({
  createReferenceAnalysis: vi.fn(),
  getReferenceAnalysis: vi.fn(),
  getHistoryCommonAnalysis: vi.fn(),
  invalidateUserPlan: vi.fn(),
  refreshProjectHistoryAfterCreate: vi.fn(),
}))
const queryClient = {}
const userId = '99999999-9999-4999-8999-999999999992'
vi.mock('@/lib/services/referenceIntelligence', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/services/referenceIntelligence')>()),
  createReferenceAnalysis: mocks.createReferenceAnalysis,
  getReferenceAnalysis: mocks.getReferenceAnalysis,
  getHistoryCommonAnalysis: mocks.getHistoryCommonAnalysis,
}))
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => queryClient }))
vi.mock('@/store/useAuthStore', () => ({ useAuthStore: (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: userId } }) }))
vi.mock('@/lib/services/planQuery', () => ({ invalidateUserPlan: mocks.invalidateUserPlan }))
vi.mock('@/lib/services/historyQuery', () => ({ refreshProjectHistoryAfterCreate: mocks.refreshProjectHistoryAfterCreate }))

import commonCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import selectedReferencesCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import { useCommonReferenceIntelligence, useReferenceIntelligence, useReferenceSubmission } from './useReferenceIntelligence'

afterEach(() => {
  mocks.createReferenceAnalysis.mockReset()
  mocks.getReferenceAnalysis.mockReset()
  mocks.getHistoryCommonAnalysis.mockReset()
  mocks.invalidateUserPlan.mockReset()
  mocks.refreshProjectHistoryAfterCreate.mockReset()
})

describe('useReferenceIntelligence', () => {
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
