import { describe, expect, it } from 'vitest'
import { createProjectWorkflow, type PlanningQuestion, type PlanningSession } from '@/lib/types/domain'
import type { Pt1PlanningSnapshot } from './pt1PlanningSnapshotStorage'
import {
  getCachedPt1PlanningSession,
  isPreparingPt1Questions,
  resolveDisplayedPt1PlanningSession,
  resolvePt1PlanningInitialSession,
  shouldFetchPt1PlanningSession,
  shouldUseStoredPt1PlanningSnapshot,
} from './pt1PlanningSessionState'

function createQuestion(overrides: Partial<PlanningQuestion> = {}): PlanningQuestion {
  return {
    questionId: 'question-1',
    slotKey: 'slot',
    title: '질문',
    question: '질문',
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

function createSnapshot(session = createPlanningSession()): Pt1PlanningSnapshot {
  return {
    version: 1,
    projectId: 'project-a',
    savedAt: '2026-01-01T00:00:00.000Z',
    session,
    draft: {
      selectedAnswers: {},
      customAnswers: {},
      fieldAnswers: {},
    },
  }
}

describe('pt1PlanningSessionState', () => {
  it('uses stored PT1 snapshot only outside chatbot mode', () => {
    const snapshot = createSnapshot()

    expect(shouldUseStoredPt1PlanningSnapshot({
      isChatbotMode: false,
      storedPt1Snapshot: snapshot,
    })).toBe(true)
    expect(shouldUseStoredPt1PlanningSnapshot({
      isChatbotMode: true,
      storedPt1Snapshot: snapshot,
    })).toBe(false)
  })

  it('ignores non-PT1 cached sessions', () => {
    expect(getCachedPt1PlanningSession(createPlanningSession({
      planningMode: 'revise',
    }))).toBeNull()
  })

  it('prefers stored snapshot over cached session for PT1 initial state', () => {
    const storedSession = createPlanningSession({ planningSessionId: 'stored-session' })
    const cachedSession = createPlanningSession({ planningSessionId: 'cached-session' })

    expect(resolvePt1PlanningInitialSession({
      shouldUseStoredPt1Snapshot: true,
      storedPt1Snapshot: createSnapshot(storedSession),
      cachedPt1PlanningSession: cachedSession,
    })?.planningSessionId).toBe('stored-session')
  })

  it('fetches PT1 session only when snapshot loading has finished and no stored snapshot is used', () => {
    expect(shouldFetchPt1PlanningSession({
      isChatbotMode: false,
      generationRequestId: null,
      isStoredSnapshotLoaded: true,
      shouldUseStoredPt1Snapshot: false,
    })).toBe(true)

    expect(shouldFetchPt1PlanningSession({
      isChatbotMode: true,
      generationRequestId: null,
      isStoredSnapshotLoaded: true,
      shouldUseStoredPt1Snapshot: false,
    })).toBe(false)
  })

  it('does not display stored PT1 snapshot in chatbot mode', () => {
    const storedSession = createPlanningSession({ planningSessionId: 'stored-session' })

    expect(resolveDisplayedPt1PlanningSession({
      isChatbotMode: true,
      planningSession: null,
      storedPt1Snapshot: createSnapshot(storedSession),
    })).toBeNull()
  })

  it('waits for stored snapshot before showing PT1 unavailable state', () => {
    expect(isPreparingPt1Questions({
      questionCount: 0,
      isPlanningSessionLoading: false,
      isChatbotMode: false,
      planningSession: null,
      isStoredSnapshotLoaded: false,
      generationRequestId: null,
    })).toBe(true)
  })
})
