// @vitest-environment jsdom

import { createElement, createRef } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ReferenceIdeationActionSidebar } from './ReferenceIdeationActionSidebar'

afterEach(cleanup)

it('opens analysis submission but keeps prompt and PDF actions unavailable', () => {
  const onOpenSubmissionModal = vi.fn()
  const submissionTriggerRef = createRef<HTMLButtonElement>()
  render(createElement(ReferenceIdeationActionSidebar, { onOpenSubmissionModal, submissionTriggerRef }))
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
  expect(screen.queryByRole('dialog')).toBeNull()
})
