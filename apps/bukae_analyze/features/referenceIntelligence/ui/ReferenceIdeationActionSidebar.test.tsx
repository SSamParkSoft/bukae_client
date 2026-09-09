// @vitest-environment jsdom

import { createElement, createRef } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import fixture from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'

const prompt = vi.hoisted(() => ({
  phase: 'idle', enabled: false, promptText: null as string | null,
  error: null as string | null, copied: false, copyError: null as string | null,
  start: vi.fn(), confirm: vi.fn(), copy: vi.fn(), close: vi.fn(), retry: vi.fn(),
}))
vi.mock('../hooks/useReferenceIdeationPrompt', () => ({ useReferenceIdeationPrompt: () => prompt }))
const ideation = fixture as ReferenceIdeation
const props = () => ({ ideation: { ...ideation, promptUnlocked: false, reportUnlocked: false }, onArtifactUnlocked: vi.fn(), onOpenSubmissionModal: vi.fn(), submissionTriggerRef: createRef<HTMLButtonElement>() })

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(prompt, { phase: 'idle', enabled: false, promptText: null, error: null, copied: false, copyError: null })
})
afterEach(cleanup)

it('opens analysis submission but keeps prompt and PDF actions unavailable', () => {
  const input = props()
  const { onOpenSubmissionModal, submissionTriggerRef } = input
  render(createElement(ReferenceIdeationActionSidebar, input))
  const analysis = screen.getByRole('button', { name: '추가 레퍼런스 분석하기' })
  expect(submissionTriggerRef.current).toBe(analysis)
  fireEvent.click(analysis)
  expect(onOpenSubmissionModal).toHaveBeenCalledTimes(1)
  for (const name of ['프롬프트 만들기', '레퍼런스 리포트 생성하기']) {
    const button = screen.getByRole('button', { name })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(button)
  }
  expect(onOpenSubmissionModal).toHaveBeenCalledTimes(1)
  expect(prompt.start).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('allows owned prompt access with rollout off, but PDF stays disabled even when owned', () => {
  const input = props()
  input.ideation.promptUnlocked = true
  input.ideation.reportUnlocked = true
  render(createElement(ReferenceIdeationActionSidebar, input))
  fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
  expect(prompt.start).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }).getAttribute('aria-disabled')).toBe('true')
  expect(screen.getAllByText(/잠금 해제됨/)).toHaveLength(2)
})

it('requires purchase consent without showing the prepared prompt', () => {
  Object.assign(prompt, { enabled: true, phase: 'confirm', promptText: 'must not leak' })
  const input = props()
  const { rerender } = render(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('dialog', { name: '프롬프트를 만들까요?' })).toBeTruthy()
  expect(screen.getByText(/200 크레딧이 차감/)).toBeTruthy()
  expect(screen.queryByText('must not leak')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '만들기' }))
  expect(prompt.confirm).toHaveBeenCalledTimes(1)
  prompt.phase = 'unlocking'
  rerender(createElement(ReferenceIdeationActionSidebar, input))
  expect((screen.getByRole('button', { name: '처리 중…' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: '취소' }) as HTMLButtonElement).disabled).toBe(true)
})

it('shows preparation and recoverable failure without a purchase control', () => {
  Object.assign(prompt, { enabled: true, phase: 'preparing' })
  const input = props()
  const { rerender } = render(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('status').textContent).toContain('원본 분석')
  expect(screen.queryByRole('button', { name: '만들기' })).toBeNull()
  Object.assign(prompt, { phase: 'error', error: '원본 분석을 불러오지 못했습니다.' })
  rerender(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('alert').textContent).toContain('원본 분석')
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(prompt.retry).toHaveBeenCalledTimes(1)
})

it('shows paid content and copy, exposing AI links only after successful copy', () => {
  Object.assign(prompt, { phase: 'ready', promptText: 'paid prompt' })
  const input = props()
  const { rerender } = render(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByText('paid prompt')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'ChatGPT' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '프롬프트 복사' }))
  expect(prompt.copy).toHaveBeenCalledTimes(1)
  prompt.copied = true
  rerender(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('link', { name: 'ChatGPT' }).getAttribute('href')).toBe('https://chatgpt.com/')
  fireEvent.click(screen.getByRole('button', { name: '프롬프트 모달 닫기' }))
  expect(prompt.close).toHaveBeenCalledTimes(1)
})
