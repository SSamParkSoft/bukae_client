// @vitest-environment jsdom

import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShootingGuidePageClient } from './ShootingGuidePageClient'

const mocks = vi.hoisted(() => ({
  bootstrap: vi.fn(),
  polling: vi.fn(),
  operationalTracking: vi.fn(),
  resolvePageState: vi.fn(),
  setViewModel: vi.fn(),
  resetViewModel: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}))
vi.mock('@/features/shootingGuide/hooks/state/useShootingGuideGenerationBootstrap', () => ({
  useShootingGuideGenerationBootstrap: mocks.bootstrap,
}))
vi.mock('@/features/shootingGuide/hooks/state/useGenerationPolling', () => ({
  useGenerationPolling: mocks.polling,
}))
vi.mock('@/features/shootingGuide/hooks/state/useGenerationOperationalTracking', () => ({
  useGenerationOperationalTracking: mocks.operationalTracking,
}))
vi.mock('@/features/shootingGuide/lib/shootingGuidePageState', () => ({
  resolveShootingGuidePageState: mocks.resolvePageState,
}))
vi.mock('@/components/loading/AnalysisLoadingOverlay', () => ({
  AnalysisLoadingOverlay: ({ visible }: { visible: boolean }) => visible ? <div data-testid="loading" /> : null,
}))
vi.mock('@/lib/hooks/useFeedbackUrl', () => ({
  useFeedbackUrl: () => null,
}))
vi.mock('@/store/useShootingGuideDocumentStore', () => ({
  useShootingGuideDocumentStore: (selector: (state: { setViewModel: typeof mocks.setViewModel; reset: typeof mocks.resetViewModel }) => unknown) => selector({
    setViewModel: mocks.setViewModel,
    reset: mocks.resetViewModel,
  }),
}))
vi.mock('./SceneCard', () => ({ SceneCard: () => null }))
vi.mock('@/components/feedback/FeedbackPrompt', () => ({ FeedbackPrompt: () => null }))
vi.mock('@/components/errors/InsufficientCreditErrorGate', () => ({ InsufficientCreditErrorGate: ({ children }: { children: ReactNode }) => children }))
vi.mock('@/components/errors/PageErrorState', () => ({ PageErrorState: () => null }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.bootstrap.mockReturnValue({
    activeGenerationRequestId: null,
    storedGenerationRequestId: null,
    activeGenerationStartError: null,
  })
  mocks.polling.mockReturnValue({ generation: null, error: null, generationFailureMessage: null })
  mocks.operationalTracking.mockReturnValue(null)
  mocks.resolvePageState.mockReturnValue({
    pageError: null,
    viewModel: null,
    isLoading: false,
    loadingLabel: '',
  })
})

function renderClient(isReferenceGuideMode: boolean, isDirectGenerationMode = false) {
  return render(
    <ShootingGuidePageClient
      projectId="project-a"
      briefVersionId="brief-a"
      generationRequestId="generation-a"
      isHistoryReviewMode={false}
      isDirectGenerationMode={isDirectGenerationMode}
      isReferenceGuideMode={isReferenceGuideMode}
      initialGeneration={null}
      initialError={null}
      feedbackPrompt={{ promptId: 'shooting-guide', title: 'title', description: 'description' }}
    />
  )
}

describe('ShootingGuidePageClient reference route boundary', () => {
  it('does not convert the removed reference mode into direct-generation mode', () => {
    renderClient(true)

    expect(mocks.bootstrap).toHaveBeenCalledWith(expect.objectContaining({ isDirectGenerationMode: false }))
  })

  it('preserves explicit direct-generation mode independently', () => {
    renderClient(false, true)

    expect(mocks.bootstrap).toHaveBeenCalledWith(expect.objectContaining({ isDirectGenerationMode: true }))
  })
})
