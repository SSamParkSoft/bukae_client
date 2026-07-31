// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('@/features/referenceIntelligence/ui/ReferenceSubmissionModal', () => ({
  ReferenceSubmissionModal: ({
    open,
    onSubmitted,
  }: {
    open: boolean
    onSubmitted: (referenceAnalysisId: string) => void
  }) => open
    ? createElement(
      'div',
      { role: 'dialog', 'aria-modal': 'true' },
      createElement('button', { type: 'button', onClick: () => onSubmitted('00000000-0000-4000-8000-000000000010') }, 'mock success'),
    )
    : null,
}))

import { AnalyzeHomeBenchmarkSubmission } from './AnalyzeHomeBenchmarkSubmission'

afterEach(() => {
  cleanup()
  mocks.push.mockReset()
})

describe('AnalyzeHomeBenchmarkSubmission', () => {
  it('opens the modal without navigating immediately', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    const entrypoint = screen.getByRole('button', {
      name: '레퍼런스 인텔리전스로 분석 시작하기',
    })
    fireEvent.click(entrypoint)

    expect(mocks.push).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(entrypoint.getAttribute('aria-expanded')).toBe('true')
  })

  it('navigates to the canonical reference status query only after success', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 인텔리전스로 분석 시작하기' }))
    fireEvent.click(screen.getByRole('button', { name: 'mock success' }))

    expect(mocks.push).toHaveBeenCalledWith('/reference?referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
