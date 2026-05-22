import { describe, expect, it } from 'vitest'
import { createProjectWorkflow, type PlanningSession } from '@/lib/types/domain'
import type { ReadyBriefViewModel } from '../types/chatbotViewModel'
import { createAiPlanningNavigationState } from './navigationState'

function createPlanningSession(overrides: Partial<PlanningSession> = {}): PlanningSession {
  return {
    planningSessionId: 'planning-session-id',
    planningStatus: 'WAITING_FOR_USER',
    planningMode: 'pt1',
    clarifyingQuestions: [],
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

function createReadyBrief(overrides: Partial<ReadyBriefViewModel> = {}): ReadyBriefViewModel {
  return {
    briefVersionId: 'brief-version-id',
    title: '기획안',
    planningSummary: '요약',
    status: 'READY',
    ...overrides,
  }
}

describe('createAiPlanningNavigationState', () => {
  it('opens chatbot when PT1 answers are saved', () => {
    const state = createAiPlanningNavigationState({
      stage: 'pt1_ready_for_chatbot',
      readyBrief: null,
      session: createPlanningSession(),
      answeredQuestionIds: ['question-1'],
      isSavingPt1Answers: false,
    })

    expect(state.canProceed).toBe(true)
    expect(state.nextTarget).toBe('chatbot')
    expect(state.planningSessionId).toBe('planning-session-id')
    expect(state.answeredQuestionIds).toEqual(['question-1'])
  })

  it('keeps shooting guide disabled until chatbot ready brief has a briefVersionId', () => {
    const state = createAiPlanningNavigationState({
      stage: 'chatbot_ready_for_generation',
      readyBrief: createReadyBrief({ briefVersionId: '' }),
      session: createPlanningSession({ planningMode: 'revise' }),
      answeredQuestionIds: [],
      isSavingPt1Answers: false,
    })

    expect(state.canProceed).toBe(false)
    expect(state.nextTarget).toBe('shooting-guide')
    expect(state.briefVersionId).toBeNull()
  })

  it('opens shooting guide when chatbot ready brief has a briefVersionId', () => {
    const state = createAiPlanningNavigationState({
      stage: 'chatbot_ready_for_generation',
      readyBrief: createReadyBrief(),
      session: createPlanningSession({ planningMode: 'revise' }),
      answeredQuestionIds: [],
      isSavingPt1Answers: false,
    })

    expect(state.canProceed).toBe(true)
    expect(state.nextTarget).toBe('shooting-guide')
    expect(state.briefVersionId).toBe('brief-version-id')
  })
})
