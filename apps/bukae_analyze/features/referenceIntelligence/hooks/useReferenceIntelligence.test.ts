// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

const mocks = vi.hoisted(() => ({ getReferenceAnalysis: vi.fn(), getHistoryCommonAnalysis: vi.fn() }))
vi.mock('@/lib/services/referenceIntelligence', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/services/referenceIntelligence')>()),
  getReferenceAnalysis: mocks.getReferenceAnalysis,
  getHistoryCommonAnalysis: mocks.getHistoryCommonAnalysis,
}))

import commonCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import selectedReferencesCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import { useCommonReferenceIntelligence, useReferenceIntelligence } from './useReferenceIntelligence'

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
