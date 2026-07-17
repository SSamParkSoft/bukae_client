// @vitest-environment jsdom

import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFinalizePlanningWhenReady } from './useFinalizePlanningWhenReady'

const mocks = vi.hoisted(() => ({
  waitFinalizedProject: vi.fn(),
  ensureGenerationStarted: vi.fn(),
  trackVercelEvent: vi.fn(),
  reportOperationalError: vi.fn(),
  invalidateCreditSummary: vi.fn(),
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

vi.mock('@/lib/services/creditQuery', () => ({
  invalidateCreditSummary: mocks.invalidateCreditSummary,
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
      '촬영가이드 생성 시작 실패 (402): {"code":"U003","message":"보유 크레딧이 부족합니다."}'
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
  mocks.reportOperationalError.mockReturnValue({ userMessage: '크레딧이 부족합니다.' })
  mocks.waitFinalizedProject.mockResolvedValue({
    briefVersionId: 'brief-a',
    title: '최종 기획안',
    planningSummary: '요약',
    status: 'READY',
  })
  mocks.ensureGenerationStarted.mockRejectedValue({ status: 402 })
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
      kind: 'insufficient_credit',
      context: 'generation_start',
      status: 402,
    })))
    expect(setErrorMessage).toHaveBeenCalledWith(
      '촬영가이드를 만들 크레딧이 부족해요. 크레딧을 구매한 뒤 다시 시도해 주세요.'
    )
  })
})
