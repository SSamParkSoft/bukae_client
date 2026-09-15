// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceResponseError } from '@/lib/services/apiError'
import { useAiPlanningStepAdvance } from './useAiPlanningStepAdvance'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  ensureGenerationStarted: vi.fn(),
  waitFinalizedProject: vi.fn(),
  invalidateQueries: vi.fn(),
  setAdvancing: vi.fn(),
  setAdvanceError: vi.fn(),
  setChatbotInitialSession: vi.fn(),
  getStoredGenerationRequestId: vi.fn(),
  trackVercelEvent: vi.fn(),
  markWorkflowStepCompleted: vi.fn(),
  postPlanningMessage: vi.fn(),
  getStoredReferenceTemplateDraft: vi.fn(),
}))

const storeState = {
  canProceed: true,
  isAdvancing: false,
  nextTarget: 'shooting-guide' as const,
  planningSessionId: null,
  answeredQuestionIds: [],
  briefVersionId: 'brief-from-store' as string | null,
  setAdvancing: mocks.setAdvancing,
  setAdvanceError: mocks.setAdvanceError,
  setChatbotInitialSession: mocks.setChatbotInitialSession,
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}))

vi.mock('@/store/useAiPlanningStore', () => ({
  useAiPlanningStore: (selector: (state: typeof storeState) => unknown) => selector(storeState),
}))

vi.mock('@/features/aiPlanning/lib/generationStartCommand', () => ({
  ensureGenerationStarted: mocks.ensureGenerationStarted,
}))

vi.mock('@/features/aiPlanning/lib/planningWorkflow', () => ({
  waitFinalizedProject: mocks.waitFinalizedProject,
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: mocks.trackVercelEvent,
}))

vi.mock('@/lib/storage/generationRequestStorage', () => ({
  getStoredGenerationRequestId: mocks.getStoredGenerationRequestId,
  storeGenerationRequestId: vi.fn(),
}))

vi.mock('@/lib/storage/workflowStepCompletionStorage', () => ({
  markWorkflowStepCompleted: mocks.markWorkflowStepCompleted,
}))

vi.mock('@/lib/services/planning', () => ({
  postPlanningMessage: mocks.postPlanningMessage,
}))

vi.mock('@/lib/storage/referenceTemplateStorage', () => ({
  buildReferenceTemplateGenerationPayload: vi.fn(() => null),
  getStoredReferenceTemplateDraft: mocks.getStoredReferenceTemplateDraft,
}))

const routeState = {
  projectId: 'project-a',
  generationRequestId: null,
  isChatbotMode: false,
} as Parameters<typeof useAiPlanningStepAdvance>[0]

async function advance() {
  const { result } = renderHook(() => useAiPlanningStepAdvance(routeState))
  await act(async () => {
    await result.current.advanceAiPlanningToNextWorkflowStep('/shooting-guide')
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  storeState.briefVersionId = 'brief-from-store'
  mocks.ensureGenerationStarted.mockResolvedValue('generation-a')
  mocks.getStoredReferenceTemplateDraft.mockReturnValue(null)
})

afterEach(cleanup)

describe('useAiPlanningStepAdvance', () => {
  it('starts generation before routing and includes the new request id', async () => {
    await advance()

    expect(mocks.ensureGenerationStarted).toHaveBeenCalledWith(expect.objectContaining({
      projectId: 'project-a',
      briefVersionId: 'brief-from-store',
      traceId: expect.any(String),
      onGenerationStarted: expect.any(Function),
    }))
    expect(mocks.push).toHaveBeenCalledWith(
      '/shooting-guide?projectId=project-a&generationRequestId=generation-a'
    )
    expect(mocks.ensureGenerationStarted.mock.invocationCallOrder[0])
      .toBeLessThan(mocks.push.mock.invocationCallOrder[0])
  })

  it('uses the finalized brief when the store has no brief version', async () => {
    storeState.briefVersionId = null
    mocks.waitFinalizedProject.mockResolvedValue({ briefVersionId: 'brief-from-server' })

    await advance()

    expect(mocks.waitFinalizedProject).toHaveBeenCalledWith('project-a')
    expect(mocks.ensureGenerationStarted).toHaveBeenCalledWith(expect.objectContaining({
      briefVersionId: 'brief-from-server',
    }))
    expect(mocks.push).toHaveBeenCalledWith(
      '/shooting-guide?projectId=project-a&generationRequestId=generation-a'
    )
  })

  it.each([
    { mode: true, label: 'chatbot' },
    { mode: false, label: 'reference-template', referenceTemplate: true },
  ])('starts generation for $label without a stored request id', async ({ mode, referenceTemplate }) => {
    const chatbotRouteState = {
      ...routeState,
      isChatbotMode: mode,
    }
    mocks.getStoredGenerationRequestId.mockReturnValue(null)
    if (referenceTemplate) {
      mocks.getStoredReferenceTemplateDraft.mockReturnValue({
        selectedCreationMode: 'reference_template',
      })
    }

    const { result } = renderHook(() => useAiPlanningStepAdvance(chatbotRouteState))
    await act(async () => {
      await result.current.advanceAiPlanningToNextWorkflowStep('/shooting-guide')
    })

    expect(mocks.ensureGenerationStarted).toHaveBeenCalledWith(expect.objectContaining({
      briefVersionId: 'brief-from-store',
    }))
    expect(mocks.push).toHaveBeenCalledWith(
      '/shooting-guide?projectId=project-a&generationRequestId=generation-a'
    )
  })

  it('reuses an existing generation request without starting another one', async () => {
    const existingRouteState = {
      ...routeState,
      generationRequestId: 'existing-generation',
    }
    const { result } = renderHook(() => useAiPlanningStepAdvance(existingRouteState))

    await act(async () => {
      await result.current.advanceAiPlanningToNextWorkflowStep('/shooting-guide')
    })

    expect(mocks.ensureGenerationStarted).not.toHaveBeenCalled()
    expect(mocks.push).toHaveBeenCalledWith(
      '/shooting-guide?projectId=project-a&generationRequestId=existing-generation'
    )
  })

  it('stores a plan error and does not route when generation start is rejected', async () => {
    mocks.ensureGenerationStarted.mockRejectedValue(new ServiceResponseError('generation', 403, JSON.stringify({ code: 'PLAN002' })))

    await advance()

    expect(mocks.push).not.toHaveBeenCalled()
    expect(mocks.setAdvanceError).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'pro_subscription_required',
      context: 'generation_start',
    }))
  })
})
