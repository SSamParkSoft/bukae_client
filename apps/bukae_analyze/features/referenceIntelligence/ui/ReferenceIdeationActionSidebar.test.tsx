// @vitest-environment jsdom

import { createElement, createRef } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import fixture from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'

const prompt = vi.hoisted(() => ({ phase: 'idle', promptText: null, error: null as string | null, planRequired: false, copied: false, copyError: null, start: vi.fn(), confirm: vi.fn(), copy: vi.fn(), closeAgentPicker: vi.fn(), close: vi.fn(), retry: vi.fn() }))
const report = vi.hoisted(() => ({ phase: 'idle', retryStep: 'prepare', objectUrl: null, error: null as string | null, planRequired: false, filename: 'report.pdf', start: vi.fn(), confirm: vi.fn(), close: vi.fn(), retry: vi.fn() }))
vi.mock('../hooks/useReferenceIdeationPrompt', () => ({ useReferenceIdeationPrompt: () => prompt }))
vi.mock('../hooks/useReferenceIdeationReport', () => ({ useReferenceIdeationReport: () => report }))
vi.mock('@/features/plan/hooks/useUserPlan', () => ({ useUserPlan: () => ({ data: { membershipState: 'BETA' } }) }))

import { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'

function props(promptAvailable: boolean, reportAvailable: boolean) {
  return {
    ideation: { ...fixture, promptAvailable, reportAvailable } as ReferenceIdeation,
    onResourceRefresh: vi.fn().mockResolvedValue(fixture as ReferenceIdeation),
    onOpenSubmissionModal: vi.fn(),
    submissionTriggerRef: createRef<HTMLButtonElement>(),
  }
}

beforeEach(() => { vi.clearAllMocks(); prompt.phase = 'idle'; report.phase = 'idle' })
afterEach(cleanup)

describe('ReferenceIdeationActionSidebar', () => {
  it('uses authoritative availability labels and delegates every action to the hooks', () => {
    render(createElement(ReferenceIdeationActionSidebar, props(true, false)))
    expect(screen.getByText('프롬프트를 확인하고 복사합니다.')).toBeTruthy()
    expect(screen.getByText('Pro 요금제에서 PDF를 만들 수 있습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))
    expect(prompt.start).toHaveBeenCalledOnce()
    expect(report.start).toHaveBeenCalledOnce()
  })

  it('uses the same single Pro dialog for prompt and report plan errors', () => {
    const view = render(createElement(ReferenceIdeationActionSidebar, props(false, false)))

    prompt.phase = 'error'
    prompt.error = 'Pro 구독이 필요한 기능입니다.'
    prompt.planRequired = true
    view.rerender(createElement(ReferenceIdeationActionSidebar, props(false, false)))

    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요' })).toBeTruthy()
    expect(screen.getByText('이 기능은 Pro 구독으로 이용할 수 있어요. 요금제와 제공 기능을 확인해 보세요.')).toBeTruthy()
    expect(screen.getAllByRole('link', { name: '요금제 확인' })).toHaveLength(1)

    prompt.phase = 'idle'
    prompt.planRequired = false
    report.phase = 'error'
    report.error = 'Pro 구독이 필요한 기능입니다.'
    report.planRequired = true
    view.rerender(createElement(ReferenceIdeationActionSidebar, props(false, false)))

    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요' })).toBeTruthy()
    expect(screen.getByText('이 기능은 Pro 구독으로 이용할 수 있어요. 요금제와 제공 기능을 확인해 보세요.')).toBeTruthy()
    expect(screen.getAllByRole('link', { name: '요금제 확인' })).toHaveLength(1)
  })
})
