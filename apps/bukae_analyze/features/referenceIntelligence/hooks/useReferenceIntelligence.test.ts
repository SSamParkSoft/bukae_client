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

function status(referenceAnalysisId: string, statusValue: 'QUEUED' | 'COMPLETED') {
  return {
    schemaVersion: 'reference-analysis-response.v1' as const,
    referenceAnalysisId,
    sourceId,
    sourceUrl: 'https://example.com/video',
    platform: 'YOUTUBE' as const,
    platformVideoId: 'video-1',
    durationSec: statusValue === 'COMPLETED' ? 5 : null,
    title: '레퍼런스',
    memo: null,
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
      .mockResolvedValueOnce(status(referenceAnalysisId, 'QUEUED'))
      .mockResolvedValueOnce(status(referenceAnalysisId, 'COMPLETED'))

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

  it('clears the previous analysis and starts polling the new URL id after navigation', async () => {
    const nextReferenceAnalysisId = '00000000-0000-4000-8000-000000000003'
    mocks.getReferenceAnalysis
      .mockResolvedValueOnce(status(referenceAnalysisId, 'QUEUED'))
      .mockResolvedValueOnce(status(nextReferenceAnalysisId, 'QUEUED'))

    const view = renderHook(({ id }: { id: string }) => useReferenceIntelligence(id), {
      initialProps: { id: referenceAnalysisId },
    })

    await act(async () => {
      await Promise.resolve()
    })
    expect(view.result.current.status?.referenceAnalysisId).toBe(referenceAnalysisId)

    view.rerender({ id: nextReferenceAnalysisId })
    expect(view.result.current.status).toBeNull()
    expect(view.result.current.result).toBeNull()

    await act(async () => {
      await Promise.resolve()
    })
    expect(view.result.current.status?.referenceAnalysisId).toBe(nextReferenceAnalysisId)
    expect(mocks.getReferenceAnalysis).toHaveBeenNthCalledWith(1, referenceAnalysisId)
    expect(mocks.getReferenceAnalysis).toHaveBeenNthCalledWith(2, nextReferenceAnalysisId)
  })

  it('ignores a delayed response from the previous URL id after navigation', async () => {
    const nextReferenceAnalysisId = '00000000-0000-4000-8000-000000000003'
    let resolveFirst: ((value: ReturnType<typeof status>) => void) | undefined
    const firstResponse = new Promise<ReturnType<typeof status>>((resolve) => {
      resolveFirst = resolve
    })
    mocks.getReferenceAnalysis
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValueOnce(status(nextReferenceAnalysisId, 'COMPLETED'))

    const view = renderHook(({ id }: { id: string }) => useReferenceIntelligence(id), {
      initialProps: { id: referenceAnalysisId },
    })
    view.rerender({ id: nextReferenceAnalysisId })

    await act(async () => {
      await Promise.resolve()
    })
    expect(view.result.current.status?.referenceAnalysisId).toBe(nextReferenceAnalysisId)

    await act(async () => {
      resolveFirst?.(status(referenceAnalysisId, 'QUEUED'))
      await Promise.resolve()
    })
    expect(view.result.current.status?.referenceAnalysisId).toBe(nextReferenceAnalysisId)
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
