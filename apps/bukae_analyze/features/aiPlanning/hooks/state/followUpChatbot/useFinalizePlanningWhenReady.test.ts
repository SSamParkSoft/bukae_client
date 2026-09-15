// @vitest-environment jsdom

import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFinalizePlanningWhenReady } from './useFinalizePlanningWhenReady'
import { ServiceResponseError } from '@/lib/services/apiError'

const mocks = vi.hoisted(() => ({
  waitFinalizedProject: vi.fn(),
  ensureGenerationStarted: vi.fn(),
  trackVercelEvent: vi.fn(),
  reportOperationalError: vi.fn(),
  invalidateUserPlan: vi.fn(),
  createOperationalTraceId: vi.fn(),
}))

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({}),
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: mocks.trackVercelEvent,
}))

vi.mock('@/lib/monitoring/clientOperationalReporter', () => ({
  reportOperationalError: mocks.reportOperationalError,
}))

vi.mock('@/lib/monitoring/operationalError', () => ({
  createOperationalTraceId: mocks.createOperationalTraceId,
}))

vi.mock('@/lib/services/planQuery', () => ({
  invalidateUserPlan: mocks.invalidateUserPlan,
}))

vi.mock('@/lib/services/planning', () => ({
  finalizePlanning: vi.fn(),
}))

vi.mock('../../../lib/generationStartCommand', () => ({
  ensureGenerationStarted: mocks.ensureGenerationStarted,
}))

vi.mock('../../../lib/planningWorkflow', () => ({
  waitFinalizedProject: mocks.waitFinalizedProject,
}))

vi.mock('../../../lib/followUpChatbot/recovery', () => ({
  getErrorMessage: vi.fn(
    () =>
      '촬영가이드 생성 시작 실패 (403): {"code":"PLAN002","message":"Pro 구독이 필요합니다."}'
  ),
  resolvePlanningRecovery: vi.fn(),
}))

const refs = {
  isFinalizingRef: { current: false },
  isMountedRef: { current: true },
}

beforeEach(() => {
  vi.clearAllMocks()
  refs.isFinalizingRef.current = false
  refs.isMountedRef.current = true
  mocks.createOperationalTraceId.mockReturnValue('trace-id')
  mocks.reportOperationalError.mockReturnValue({ userMessage: '요금제를 확인해주세요.' })
  mocks.waitFinalizedProject.mockResolvedValue({
    briefVersionId: 'brief-a',
    title: '최종 기획안',
    planningSummary: '요약',
    status: 'READY',
  })
  mocks.ensureGenerationStarted.mockRejectedValue(new ServiceResponseError('generation', 403, JSON.stringify({ code: 'PLAN002' })))
})

afterEach(cleanup)

describe('useFinalizePlanningWhenReady', () => {
  it('preserves a structured generation error alongside the existing message', async () => {
    const setErrorMessage = vi.fn()
    const setFinalizeError = vi.fn()
    const setIsSubmitting = vi.fn()
    const setStageMessage = vi.fn()

    renderHook(() => useFinalizePlanningWhenReady({
      enabled: true,
      projectId: 'project-a',
      session: {
        planningSessionId: 'session-a',
        readyForApproval: true,
      } as never,
      currentQuestion: null,
      canFinalizeCurrentPlanning: false,
      isComplete: false,
      isReadyForApproval: true,
      isFinalizingRef: refs.isFinalizingRef,
      isMountedRef: refs.isMountedRef,
      applyFinalizedProject: vi.fn(),
      setIsSubmitting,
      setStageMessage,
      setErrorMessage,
      setFinalizeError,
    }))

    await waitFor(() => expect(setFinalizeError).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'pro_subscription_required',
      context: 'generation_start',
      status: 403,
    })))
    expect(setErrorMessage).toHaveBeenCalledWith(
      '촬영가이드를 만들 수 있는 요금제가 필요해요. 요금제를 확인한 뒤 다시 시도해 주세요.'
    )
  })
})
