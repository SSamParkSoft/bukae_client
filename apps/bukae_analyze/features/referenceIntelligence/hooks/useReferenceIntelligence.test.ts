// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getReferenceAnalysis: vi.fn(),
  getHistoryCommonAnalysis: vi.fn(),
  getReferenceHistory: vi.fn(),
  createReferenceAnalysis: vi.fn(),
  createReferenceCategory: vi.fn(),
  getReferenceCategories: vi.fn(),
  createCommonReferenceAnalysis: vi.fn(),
  getCommonReferenceAnalysis: vi.fn(),
  createReferencePrompt: vi.fn(),
}))

vi.mock('@/lib/services/referenceIntelligence', () => mocks)

import { useCommonReferenceIntelligence, useReferenceIntelligence } from './useReferenceIntelligence'

const referenceAnalysisId = '00000000-0000-4000-8000-000000000001'
const sourceId = '00000000-0000-4000-8000-000000000002'

function status(statusValue: 'QUEUED' | 'COMPLETED') {
  return {
    schemaVersion: 'reference-individual.v1' as const,
    referenceAnalysisId,
    sourceId,
    status: statusValue,
    failure: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    result: null,
  }
}

function commonStatus(statusValue: 'QUEUED' | 'COMPLETED') {
  return {
    schemaVersion: 'reference-common.v1' as const,
    commonAnalysisId: referenceAnalysisId,
    sourceIds: [sourceId],
    status: statusValue,
    failure: null,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    result: null,
    thumbnailMosaic: [],
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  Object.values(mocks).forEach((mock) => mock.mockReset())
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useReferenceIntelligence', () => {
  it('fetches immediately, polls after 2500ms, and stops at terminal status', async () => {
    mocks.getReferenceAnalysis
      .mockResolvedValueOnce(status('QUEUED'))
      .mockResolvedValueOnce(status('COMPLETED'))

    renderHook(() => useReferenceIntelligence(referenceAnalysisId))

    await act(async () => {
      await Promise.resolve()
    })
    expect(mocks.getReferenceAnalysis).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2499)
    })
    expect(mocks.getReferenceAnalysis).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(mocks.getReferenceAnalysis).toHaveBeenCalledTimes(2)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(mocks.getReferenceAnalysis).toHaveBeenCalledTimes(2)
  })

  it('polls the history Common envelope immediately and every 2500ms until terminal', async () => {
    mocks.getHistoryCommonAnalysis
      .mockResolvedValueOnce(commonStatus('QUEUED'))
      .mockResolvedValueOnce(commonStatus('COMPLETED'))

    renderHook(() => useCommonReferenceIntelligence(referenceAnalysisId))

    await act(async () => {
      await Promise.resolve()
    })
    expect(mocks.getHistoryCommonAnalysis).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500)
    })
    expect(mocks.getHistoryCommonAnalysis).toHaveBeenCalledTimes(2)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(mocks.getHistoryCommonAnalysis).toHaveBeenCalledTimes(2)
  })
})
