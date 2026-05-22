import { describe, expect, it } from 'vitest'
import { createProjectWorkflow, type PlanningQuestion, type PlanningSession } from '@/lib/types/domain'
import { createFollowUpQuestionWorkflow } from './workflow'

function createQuestion(overrides: Partial<PlanningQuestion> = {}): PlanningQuestion {
  return {
    questionId: 'question-1',
    slotKey: 'slot',
    title: '질문',
    question: 'PT1 질문',
    referenceInsight: null,
    reasonWhyAsked: null,
    responseType: 'free_text',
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

describe('createFollowUpQuestionWorkflow', () => {
  it('does not render PT1 clarifying questions as chatbot questions', () => {
    const workflow = createFollowUpQuestionWorkflow(createPlanningSession())

    expect(workflow.activeQuestions).toHaveLength(0)
  })

  it('renders PT2 questions in a PT1 planning session after workspace entry', () => {
    const workflow = createFollowUpQuestionWorkflow(createPlanningSession({
      clarifyingQuestions: [
        createQuestion({
          questionId: 'pt2-question-1',
          question: 'PT2 질문',
        }),
      ],
      messages: [
        {
          messageId: 'message-1',
          role: 'assistant',
          message: 'PT2 질문',
          messageType: 'clarifying_question',
          payload: {
            event_type: 'pt2_question',
            question_id: 'pt2-question-1',
          },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    }))

    expect(workflow.activeQuestions).toHaveLength(1)
    expect(workflow.activeQuestions[0]?.question).toBe('PT2 질문')
  })
})
