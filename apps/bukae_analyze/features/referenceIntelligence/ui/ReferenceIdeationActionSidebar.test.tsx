// @vitest-environment jsdom

import { createElement, createRef } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ReferenceIdeation } from '@/lib/types/domain/referenceIdeation'
import fixture from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'

const prompt = vi.hoisted(() => ({
  phase: 'idle', promptText: null as string | null,
  error: null as string | null, copied: false, copyError: null as string | null,
  start: vi.fn(), confirm: vi.fn(), copy: vi.fn(), close: vi.fn(), retry: vi.fn(),
}))
vi.mock('../hooks/useReferenceIdeationPrompt', () => ({ useReferenceIdeationPrompt: () => prompt }))
const report = vi.hoisted(() => ({
  phase: 'idle', retryStep: 'prepare', objectUrl: null as string | null, error: null as string | null,
  filename: 'reference-ideation-test.pdf', start: vi.fn(), confirm: vi.fn(), close: vi.fn(), retry: vi.fn(),
}))
vi.mock('../hooks/useReferenceIdeationReport', () => ({ useReferenceIdeationReport: () => report }))
const ideation = fixture as ReferenceIdeation
const props = () => ({ ideation: { ...ideation, promptUnlocked: false, reportUnlocked: false }, onArtifactUnlocked: vi.fn(), onOpenSubmissionModal: vi.fn(), submissionTriggerRef: createRef<HTMLButtonElement>() })

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(prompt, { phase: 'idle', promptText: null, error: null, copied: false, copyError: null })
  Object.assign(report, { phase: 'idle', retryStep: 'prepare', objectUrl: null, error: null })
})
afterEach(cleanup)

it('opens analysis, prompt and PDF actions without environment flags', () => {
  const input = props()
  const { onOpenSubmissionModal, submissionTriggerRef } = input
  render(createElement(ReferenceIdeationActionSidebar, input))
  const analysis = screen.getByRole('button', { name: '추가 레퍼런스 분석하기' })
  expect(submissionTriggerRef.current).toBe(analysis)
  fireEvent.click(analysis)
  expect(onOpenSubmissionModal).toHaveBeenCalledTimes(1)
  const promptButton = screen.getByRole('button', { name: '프롬프트 만들기' })
  expect(promptButton.getAttribute('aria-disabled')).toBeNull()
  fireEvent.click(promptButton)
  const reportButton = screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' })
  expect(reportButton.getAttribute('aria-disabled')).toBeNull()
  fireEvent.click(reportButton)
  expect(report.start).toHaveBeenCalledTimes(1)
  expect(onOpenSubmissionModal).toHaveBeenCalledTimes(1)
  expect(prompt.start).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('allows access to both owned artifacts', () => {
  const input = props()
  input.ideation.promptUnlocked = true
  input.ideation.reportUnlocked = true
  render(createElement(ReferenceIdeationActionSidebar, input))
  fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
  expect(prompt.start).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: '레퍼런스 리포트 생성하기' }))
  expect(report.start).toHaveBeenCalledTimes(1)
  expect(screen.getAllByText(/잠금 해제됨/)).toHaveLength(2)
})

it('requires 100 credit REPORT consent and blocks other artifact actions while open', () => {
  report.phase = 'confirm'
  const input = props()
  const { rerender } = render(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('dialog', { name: '리포트를 만들까요?' })).toBeTruthy()
  expect(screen.getByText(/100 크레딧이 차감/)).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'PDF 다운로드' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '프롬프트 만들기' }))
  expect(prompt.start).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '만들기' }))
  expect(report.confirm).toHaveBeenCalledTimes(1)
  report.phase = 'unlocking'
  rerender(createElement(ReferenceIdeationActionSidebar, input))
  expect((screen.getByRole('button', { name: '처리 중…' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: '취소' }) as HTMLButtonElement).disabled).toBe(true)
})

it('shows PDF preparation, generation and retry states without exposing download', () => {
  report.phase = 'preparing'
  const input = props()
  const { rerender } = render(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('status').textContent).toContain('원본 분석')
  report.phase = 'generating'
  rerender(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('status').textContent).toContain('PDF')
  expect((screen.getByRole('button', { name: '리포트 모달 닫기' }) as HTMLButtonElement).disabled).toBe(true)
  Object.assign(report, { phase: 'error', retryStep: 'generate', error: '추가 결제 없이 다시 생성할 수 있습니다.' })
  rerender(createElement(ReferenceIdeationActionSidebar, input))
  expect(screen.getByRole('alert').textContent).toContain('추가 결제 없이')
  expect(screen.getByRole('button', { name: '새로고침' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(report.retry).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('link', { name: 'PDF 다운로드' })).toBeNull()
})

it('provides explicit preview and download links even if the automatic preview was blocked', () => {
  Object.assign(report, { phase: 'ready', objectUrl: 'blob:paid-report' })
  render(createElement(ReferenceIdeationActionSidebar, props()))
  const download = screen.getByRole('link', { name: 'PDF 다운로드' })
  expect(download.getAttribute('href')).toBe('blob:paid-report')
  expect(download.getAttribute('download')).toBe(report.filename)
  expect(screen.getByRole('link', { name: 'PDF 미리보기' }).getAttribute('target')).toBe('_blank')
  fireEvent.click(screen.getByRole('button', { name: '리포트 모달 닫기' }))
  expect(report.close).toHaveBeenCalledTimes(1)
})

it('requires purchase consent without showing the prepared prompt', () => {
  Object.assign(prompt, { phase: 'confirm', promptText: 'must not leak' })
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
  Object.assign(prompt, { phase: 'preparing' })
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
