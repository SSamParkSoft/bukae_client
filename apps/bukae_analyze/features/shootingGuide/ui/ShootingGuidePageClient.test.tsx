// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import ShootingGuideLoading from '@/app/(shell)/shooting-guide/loading'
import { ShootingGuidePageClient } from './ShootingGuidePageClient'

const mocks = vi.hoisted(() => ({
  bootstrap: vi.fn(),
  polling: vi.fn(),
  operationalTracking: vi.fn(),
  resolvePageState: vi.fn(),
  setViewModel: vi.fn(),
  resetViewModel: vi.fn(),
  pageErrorState: vi.fn(),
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
vi.mock('@/components/errors/InsufficientCreditErrorGate', () => ({ InsufficientCreditErrorGate: ({ children }: { children: ReactNode }) => <div data-testid="credit-gate">{children}</div> }))
vi.mock('@/components/errors/PageErrorState', () => ({
  PageErrorState: mocks.pageErrorState,
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.pageErrorState.mockImplementation(({ title }: { title: string }) => <div>{title}</div>)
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

describe('ShootingGuidePageClient page states', () => {
  it('renders the route loading state without a positioned page wrapper', () => {
    const { container } = render(<ShootingGuideLoading />)

    const pageState = screen.getByText('촬영가이드와 스크립트를 불러오는 중입니다.')
      .closest('[data-page-state]')
    expect(pageState).not.toBeNull()
    expect(pageState?.parentElement).toBe(container)
  })

  it('centers page errors while retaining the credit gate and error actions', () => {
    const pageError = createAppError('server_error', 'generation_bootstrap')
    mocks.resolvePageState.mockReturnValue({
      pageError,
      viewModel: null,
      isLoading: false,
      loadingLabel: '',
    })

    renderClient(false)

    expect(screen.getByText(pageError.title).closest('.absolute.inset-0')).not.toBeNull()
    expect(screen.getByTestId('credit-gate').contains(screen.getByText(pageError.title))).toBe(true)
    expect(mocks.pageErrorState.mock.calls[0][0]).toEqual(expect.objectContaining({
      actions: expect.arrayContaining([expect.objectContaining({ label: '새로고침' })]),
    }))
    expect(mocks.pageErrorState.mock.calls[0][0].className).toBeUndefined()
  })

  it('centers generation failures and retains the home action', () => {
    mocks.polling.mockReturnValue({ generation: null, error: null, generationFailureMessage: '생성 실패' })

    renderClient(false)

    expect(screen.getByText('생성 실패').closest('.absolute.inset-0')).not.toBeNull()
    expect(mocks.pageErrorState.mock.calls[0][0]).toEqual(expect.objectContaining({
      actions: [expect.objectContaining({ label: '처음으로', href: '/' })],
    }))
    expect(mocks.pageErrorState.mock.calls[0][0].className).toBeUndefined()
  })

  it('preserves the generation polling overlay', () => {
    mocks.resolvePageState.mockReturnValue({
      pageError: null,
      viewModel: null,
      isLoading: true,
      loadingLabel: '촬영가이드를 생성 중입니다.',
    })

    renderClient(false)

    expect(screen.getByTestId('loading').parentElement?.className).toBe('relative min-h-[640px]')
  })
})
