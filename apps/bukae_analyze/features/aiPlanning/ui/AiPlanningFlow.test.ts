// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import { AiPlanningFlow } from './AiPlanningFlow'

const mocks = vi.hoisted(() => ({
  dismissFinalizeError: vi.fn(),
  replace: vi.fn(),
  useAiPlanningRouter: vi.fn(),
  useReferenceTemplatePreparation: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))

vi.mock('@/lib/analytics/vercelEvents', () => ({
  trackVercelEvent: vi.fn(),
}))

vi.mock('@/features/planningSetup/hooks/state/useReferenceTemplatePreparation', () => ({
  useReferenceTemplatePreparation: mocks.useReferenceTemplatePreparation,
}))

vi.mock('@/features/aiPlanning/hooks/state/useAiPlanningRouter', () => ({
  useAiPlanningRouter: mocks.useAiPlanningRouter,
}))

vi.mock('./FollowUpPlanningView', () => ({
  FollowUpPlanningView: () => createElement('p', null, '현재 챗봇 화면'),
}))

vi.mock('./PlanningSessionError', () => ({
  PlanningSessionError: ({ message }: { message: string }) => createElement('p', null, `기존 오류 화면: ${message}`),
}))

vi.mock('./PlanningSessionLoading', () => ({
  PlanningSessionLoading: () => createElement('p', null, '로딩'),
}))

vi.mock('./Pt1PlanningView', () => ({
  Pt1PlanningView: () => createElement('p', null, 'PT1 화면'),
}))

const baseChatbot = {
  messages: [],
  currentQuestions: [],
  readyBrief: null,
  answer: '',
  isSubmitting: false,
  isComplete: false,
  onAnswerChange: vi.fn(),
  onSubmit: vi.fn(),
}

function renderChatbot(overrides: Record<string, unknown> = {}) {
  mocks.useAiPlanningRouter.mockReturnValue({
    pt1: {
      errorMessage: null,
      appError: null,
      saveError: null,
      viewProps: {},
    },
    chatbot: {
      ...baseChatbot,
      errorMessage: 'Pro 구독이 필요합니다.',
      finalizeError: createAppError('pro_subscription_required', 'generation_start', 402),
      dismissFinalizeError: mocks.dismissFinalizeError,
      ...overrides,
    },
    stage: 'chatbot_finalizing',
  })
  mocks.useReferenceTemplatePreparation.mockReturnValue({ draft: null })

  render(createElement(AiPlanningFlow, {
    projectId: 'project-a',
    mode: 'chatbot',
    generationRequestId: null,
  }))
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(cleanup)

describe('AiPlanningFlow chatbot finalize errors', () => {
  it('keeps the chatbot screen behind the shared plan dialog and dismisses in place', () => {
    renderChatbot()

    expect(screen.getByText('현재 챗봇 화면')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Pro 구독이 필요한 기능입니다' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '요금제 안내 닫기' }))
    expect(mocks.dismissFinalizeError).toHaveBeenCalledTimes(1)
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('keeps the existing PlanningSessionError for non-plan finalize errors', () => {
    renderChatbot({
      finalizeError: createAppError('network_error', 'generation_start'),
      errorMessage: '네트워크 오류',
    })

    expect(screen.getByText('기존 오류 화면: 네트워크 오류')).toBeTruthy()
    expect(screen.queryByText('현재 챗봇 화면')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the existing PlanningSessionError when no structured finalize error exists', () => {
    renderChatbot({
      finalizeError: null,
      errorMessage: '기존 챗봇 오류',
    })

    expect(screen.getByText('기존 오류 화면: 기존 챗봇 오류')).toBeTruthy()
    expect(screen.queryByText('현재 챗봇 화면')).toBeNull()
  })
})
