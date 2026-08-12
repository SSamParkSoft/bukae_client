// @vitest-environment jsdom

import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AnalyzeWorkflowRouteState } from './useAnalyzeWorkflowRouteState'
import { useAnalyzeWorkflowStepAccess } from './useAnalyzeWorkflowStepAccess'

function createRouteState(
  overrides: Partial<AnalyzeWorkflowRouteState> = {}
): AnalyzeWorkflowRouteState {
  return {
    pathname: '/analysis',
    projectId: 'project-a',
    generationRequestId: 'generation-a',
    mode: 'history',
    currentStepIndex: 0,
    currentStep: { label: 'AI 분석', path: '/analysis' },
    previousStep: null,
    nextStep: { label: '기획 프리세팅', path: '/planning-setup' },
    isHomePage: false,
    isFirstStep: true,
    isLastStep: false,
    isAnalysisStep: true,
    isDirectGenerationMode: false,
    isPlanningSetupStep: false,
    isAiPlanningStep: false,
    isChatbotMode: false,
    ...overrides,
  }
}

describe('useAnalyzeWorkflowStepAccess', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    window.localStorage.clear()
  })

  it('allows history review projects to open only analysis and shooting guide steps', () => {
    const { result } = renderHook(() => useAnalyzeWorkflowStepAccess(createRouteState()))

    expect(result.current.canOpenStepIndex(0)).toBe(true)
    expect(result.current.canOpenStepIndex(1)).toBe(false)
    expect(result.current.canOpenStepIndex(2)).toBe(false)
    expect(result.current.canOpenStepIndex(3)).toBe(true)
  })
})
