// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import { AnalyzeWorkflowNextStepSidebar } from './AnalyzeWorkflowNextStepSidebar'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  advance: vi.fn(),
  setAdvanceError: vi.fn(),
}))

const storeState = {
  isSavingPt1Answers: false,
  isAdvancing: false,
  nextTarget: 'shooting-guide' as const,
  advanceError: createAppError('pro_subscription_required', 'generation_start') as ReturnType<typeof createAppError> | null,
  setAdvanceError: mocks.setAdvanceError,
}

const routeState = {
  pathname: '/ai-planning',
  projectId: 'project-a',
  generationRequestId: null,
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  motion: { div: 'div' },
}))

vi.mock('@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowRouteState', () => ({
  useAnalyzeWorkflowRouteState: () => routeState,
}))

vi.mock('@/features/analyzeWorkflow/useAnalyzeWorkflowNextStep', () => ({
  useAnalyzeWorkflowNextStep: () => ({
    shouldRenderNextStepButton: true,
    isNextStepButtonDisabled: false,
    isSubmittingPlanningSetup: false,
    advanceToNextWorkflowStep: mocks.advance,
  }),
}))

vi.mock('@/store/useAiPlanningStore', () => ({
  useAiPlanningStore: (selector: (state: typeof storeState) => unknown) => selector(storeState),
}))

vi.mock('@/store/useShootingGuideDocumentStore', () => ({
  useShootingGuideDocumentStore: (selector: (state: { viewModel: null }) => unknown) => selector({ viewModel: null }),
}))

describe('AnalyzeWorkflowNextStepSidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    storeState.advanceError = createAppError('pro_subscription_required', 'generation_start')
  })

  afterEach(cleanup)

  it('keeps the sidebar visible behind the shared plan dialog and clears only the error', () => {
    render(createElement(AnalyzeWorkflowNextStepSidebar))

    expect(screen.getByRole('dialog', { name: 'Pro 구독이 필요한 기능입니다' })).toBeTruthy()
    const background = document.querySelector('.contents')
    expect(background).toBeTruthy()
    expect(background?.getAttribute('aria-hidden')).toBe('true')
    expect(background?.querySelector('button')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '요금제 안내 닫기' }))
    expect(mocks.setAdvanceError).toHaveBeenCalledWith(null)
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('keeps the existing status card for non-plan advance errors', () => {
    storeState.advanceError = createAppError('network_error', 'generation_start')

    render(createElement(AnalyzeWorkflowNextStepSidebar))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('연결 상태를 확인해주세요')).toBeTruthy()
    expect(screen.getByText('네트워크 문제이거나 일시적인 오류일 수 있습니다. 잠시 후 화면을 새로고침해 주세요.')).toBeTruthy()
  })

  it('hides the next-step control on the reference route', () => {
    routeState.pathname = '/reference'
    storeState.advanceError = null

    render(createElement(AnalyzeWorkflowNextStepSidebar))

    expect(screen.queryByRole('button', { name: '다음 단계' })).toBeNull()
  })
})
