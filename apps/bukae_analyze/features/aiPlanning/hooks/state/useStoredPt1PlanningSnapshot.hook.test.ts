// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createProjectWorkflow, type PlanningQuestion, type PlanningSession } from '@/lib/types/domain'
import { storePt1PlanningSnapshot } from '@/features/aiPlanning/lib/pt1PlanningSnapshotStorage'
import { useStoredPt1PlanningSnapshot } from './useStoredPt1PlanningSnapshot'

function createQuestion(overrides: Partial<PlanningQuestion> = {}): PlanningQuestion {
  return {
    questionId: 'question-1',
    slotKey: 'slot',
    title: 'Question',
    question: 'Question',
    referenceInsight: null,
    reasonWhyAsked: null,
    responseType: 'single_select',
    required: true,
    allowCustom: false,
    customPlaceholder: null,
    options: [],
    fields: [],
    ...overrides,
  }
}

function createPlanningSession(overrides: Partial<PlanningSession> = {}): PlanningSession {
  return {
    planningSessionId: 'planning-session-id',
    planningStatus: 'WAITING_FOR_USER',
    planningMode: 'pt1',
    clarifyingQuestions: [createQuestion()],
    canonicalSlotState: null,
    candidateAngles: [],
    messages: [],
    planningSurface: null,
    planningArtifacts: null,
    readyForApproval: false,
    failure: null,
    projectStatus: null,
    currentStep: null,
    projectWorkflow: createProjectWorkflow({
      status: null,
      currentStep: null,
    }),
    ...overrides,
  }
}

describe('useStoredPt1PlanningSnapshot', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    window.localStorage.clear()
  })

  it('loads stored PT1 snapshot after mount', () => {
    storePt1PlanningSnapshot({
      projectId: 'project-a',
      session: createPlanningSession(),
      draft: {
        selectedAnswers: {
          'question-1': 'option-a',
        },
        customAnswers: {},
        fieldAnswers: {},
      },
    })

    const { result } = renderHook(() => useStoredPt1PlanningSnapshot('project-a'))

    expect(result.current.isLoaded).toBe(false)
    expect(result.current.snapshot).toBeNull()

    act(() => {
      vi.runOnlyPendingTimers()
    })

    expect(result.current.isLoaded).toBe(true)
    expect(result.current.snapshot?.projectId).toBe('project-a')
    expect(result.current.snapshot?.draft.selectedAnswers['question-1']).toBe('option-a')
  })

  it('hides previous snapshot while project id changes', () => {
    storePt1PlanningSnapshot({
      projectId: 'project-a',
      session: createPlanningSession({ planningSessionId: 'session-a' }),
      draft: {
        selectedAnswers: {},
        customAnswers: {},
        fieldAnswers: {},
      },
    })

    const { result, rerender } = renderHook(
      ({ projectId }) => useStoredPt1PlanningSnapshot(projectId),
      { initialProps: { projectId: 'project-a' } }
    )

    act(() => {
      vi.runOnlyPendingTimers()
    })
    expect(result.current.snapshot?.projectId).toBe('project-a')

    rerender({ projectId: 'project-b' })

    expect(result.current.isLoaded).toBe(false)
    expect(result.current.snapshot).toBeNull()
  })
})
