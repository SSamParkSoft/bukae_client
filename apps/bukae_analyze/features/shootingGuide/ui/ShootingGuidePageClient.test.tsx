// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import ShootingGuideLoading from '@/app/(shell)/shooting-guide/loading'
import { ShootingGuidePageClient } from './ShootingGuidePageClient'

const mocks = vi.hoisted(() => ({
  sceneCard: vi.fn(),
  polling: vi.fn(),
  resolvePageState: vi.fn(),
  setViewModel: vi.fn(),
  resetViewModel: vi.fn(),
  pageErrorState: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}))
vi.mock('@/features/shootingGuide/hooks/state/useGenerationPolling', () => ({
  useGenerationPolling: mocks.polling,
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
vi.mock('./SceneCard', () => ({ SceneCard: mocks.sceneCard }))
vi.mock('@/components/feedback/FeedbackPrompt', () => ({ FeedbackPrompt: () => null }))
vi.mock('@/components/errors/PlanAccessErrorGate', () => ({ PlanAccessErrorGate: ({ children }: { children: ReactNode }) => <div data-testid="plan-gate">{children}</div> }))
vi.mock('@/components/errors/PageErrorState', () => ({
  PageErrorState: mocks.pageErrorState,
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  mocks.pageErrorState.mockImplementation(({ title }: { title: string }) => <div>{title}</div>)
  mocks.polling.mockReturnValue({ generation: null, error: null, generationFailureMessage: null })
  mocks.resolvePageState.mockReturnValue({
    pageError: null,
    viewModel: null,
    isLoading: false,
    loadingLabel: '',
  })
})

function renderClient() {
  return render(
    <ShootingGuidePageClient
      projectId="project-a"
      generationRequestId="generation-a"
      initialGeneration={null}
      initialError={null}
      feedbackPrompt={{ promptId: 'shooting-guide', title: 'title', description: 'description' }}
    />
  )
}

describe('ShootingGuidePageClient historical read boundary', () => {
  it('uses the explicit generation ID without starting a generation', () => {
    renderClient()
    expect(mocks.polling).toHaveBeenCalledWith('project-a', 'generation-a', null, null)
    expect(mocks.resolvePageState).toHaveBeenCalledWith(expect.objectContaining({ activeGenerationRequestId: 'generation-a' }))
  })

  it('renders historical scenes read-only and keeps them available to PDF export', () => {
    const viewModel = { scenes: [{ sceneKey: 'scene-a' }] }
    mocks.resolvePageState.mockReturnValue({ pageError: null, viewModel, isLoading: false, loadingLabel: '' })
    mocks.sceneCard.mockReturnValue(null)
    renderClient()
    expect(mocks.sceneCard.mock.calls[0][0].onScriptChange).toBeUndefined()
    expect(mocks.setViewModel).toHaveBeenCalledWith(viewModel)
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

  it('centers page errors while retaining the plan gate and error actions', () => {
    const pageError = createAppError('server_error', 'generation_bootstrap')
    mocks.resolvePageState.mockReturnValue({
      pageError,
      viewModel: null,
      isLoading: false,
      loadingLabel: '',
    })

    renderClient()

    expect(screen.getByText(pageError.title).closest('.absolute.inset-0')).not.toBeNull()
    expect(screen.getByTestId('plan-gate').contains(screen.getByText(pageError.title))).toBe(true)
    expect(mocks.pageErrorState.mock.calls[0][0]).toEqual(expect.objectContaining({
      actions: expect.arrayContaining([expect.objectContaining({ label: '다시 시도' })]),
    }))
    expect(mocks.pageErrorState.mock.calls[0][0].className).toBeUndefined()
  })

  it('centers generation failures and retains the home action', () => {
    mocks.polling.mockReturnValue({ generation: null, error: null, generationFailureMessage: '생성 실패' })

    renderClient()

    expect(screen.getByText('생성 실패').closest('.absolute.inset-0')).not.toBeNull()
    expect(mocks.pageErrorState.mock.calls[0][0]).toEqual(expect.objectContaining({
      actions: [expect.objectContaining({ label: '목록으로', href: '/projects' })],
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

    renderClient()

    expect(screen.getByTestId('loading').parentElement?.className).toBe('relative min-h-[640px]')
  })
  it('shows stalled polling with a read retry and no generation action', () => {
    const retry = vi.fn()
    mocks.polling.mockReturnValue({ generation: null, error: null, generationFailureMessage: null, isStalled: true, retry })
    renderClient()
    expect(mocks.pageErrorState.mock.calls[0][0]).toEqual(expect.objectContaining({
      title: '작업 상태 조회가 멈췄어요',
      actions: [{ label: '다시 시도', onClick: retry }, expect.objectContaining({ href: '/projects' })],
    }))
  })

})
