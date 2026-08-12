// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnalyzeWorkflowProgressSidebar } from './AnalyzeWorkflowProgressSidebar'

const routeState = {
  pathname: '/reference',
  projectId: null,
  generationRequestId: null,
  previousStep: null,
  isHomePage: false,
  isFirstStep: true,
  isChatbotMode: false,
  isAnalysisStep: false,
  isDirectGenerationMode: false,
}

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/config/layout', () => ({ LAYOUT: { SIDEBAR_WIDTH: 240, STEP_INDICATOR_TOP: 0, NAV_BUTTON_BOTTOM: 0 } }))
vi.mock('@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowRouteState', () => ({
  useAnalyzeWorkflowRouteState: () => routeState,
}))
vi.mock('@/features/analyzeWorkflow/hooks/useAnalyzeWorkflowStepAccess', () => ({
  useAnalyzeWorkflowStepAccess: () => ({ canOpenPreviousStep: false }),
}))
vi.mock('@/features/analyzeWorkflow/lib/analyzeWorkflowSteps', () => ({
  buildAnalyzeWorkflowStepPath: vi.fn(),
}))
vi.mock('@/features/analyzeWorkflow/ui/AnalyzeWorkflowStepList', () => ({
  AnalyzeWorkflowStepList: () => createElement('div', null, 'step list'),
}))

afterEach(cleanup)

describe('AnalyzeWorkflowProgressSidebar', () => {
  it('hides the legacy indicator and previous control on the reference route', () => {
    render(createElement(AnalyzeWorkflowProgressSidebar))

    expect(screen.queryByText('step list')).toBeNull()
    expect(screen.queryByRole('button', { name: '이전 단계' })).toBeNull()
  })
})
