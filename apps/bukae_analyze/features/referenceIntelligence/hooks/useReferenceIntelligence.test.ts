// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'

const mocks = vi.hoisted(() => ({ getReferenceAnalysis: vi.fn() }))
vi.mock('@/lib/services/referenceIntelligence', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/services/referenceIntelligence')>()),
  getReferenceAnalysis: mocks.getReferenceAnalysis,
}))

import { useReferenceIntelligence } from './useReferenceIntelligence'

describe('useReferenceIntelligence', () => {
  it('loads a current v3 completed result with retained entitlement state', async () => {
    mocks.getReferenceAnalysis.mockResolvedValue(basicResponse)
    const { result } = renderHook(() => useReferenceIntelligence(basicResponse.referenceAnalysisId))
    await waitFor(() => expect(result.current.status?.status).toBe('COMPLETED'))
    expect(result.current.status?.promptUnlocked).toBe(true)
    expect(result.current.status?.reportUnlocked).toBe(false)
    await act(async () => {})
  })
})
