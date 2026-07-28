// @vitest-environment jsdom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Generation } from '@/lib/types/domain'
import { useGenerationOperationalTracking } from './useGenerationOperationalTracking'

const mocks = vi.hoisted(() => ({
  trackVercelEvent: vi.fn(),
  storeGenerationRequestId: vi.fn(),
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: mocks.trackVercelEvent,
}))

vi.mock('@/lib/storage/generationRequestStorage', () => ({
  storeGenerationRequestId: mocks.storeGenerationRequestId,
}))

function createCompletedGeneration(): Generation {
  return {
    generationRequestId: 'generation-a',
    briefVersionId: 'brief-a',
    generationStatus: 'COMPLETED',
    generationMode: 'single',
    workflow: { status: 'completed', rawStatus: 'COMPLETED' },
  } as Generation
}

describe('useGenerationOperationalTracking', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('tracks completion for a normal shooting-guide generation', async () => {
    renderHook(() => useGenerationOperationalTracking({
      projectId: 'project-a',
      activeGenerationRequestId: 'generation-a',
      isHistoryReviewMode: false,
      generation: createCompletedGeneration(),
      generationFailureMessage: null,
      error: null,
      initialError: null,
    }))

    await waitFor(() => expect(mocks.trackVercelEvent).toHaveBeenCalledWith(
      'generation_completed',
      expect.objectContaining({
        projectId: 'project-a',
        generationRequestId: 'generation-a',
      })
    ))
  })

  it('does not report any operational event while reviewing history', async () => {
    renderHook(() => useGenerationOperationalTracking({
      projectId: 'project-a',
      activeGenerationRequestId: 'generation-a',
      isHistoryReviewMode: true,
      generation: createCompletedGeneration(),
      generationFailureMessage: null,
      error: null,
      initialError: null,
    }))

    await waitFor(() => expect(mocks.storeGenerationRequestId).toHaveBeenCalled())
    expect(mocks.trackVercelEvent).not.toHaveBeenCalled()
  })
})
