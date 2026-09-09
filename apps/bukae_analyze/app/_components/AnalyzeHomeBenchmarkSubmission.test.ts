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

vi.mock('./AnalyzeHomeCommonAnalysisModal', () => ({
  AnalyzeHomeCommonAnalysisModal: ({
    open,
    onSubmitted,
  }: {
    open: boolean
    onSubmitted: (referenceIdeationId: string) => void
  }) => open
    ? createElement(
      'div',
      { role: 'dialog', 'aria-modal': 'true', 'aria-label': '공통 분석 시작' },
      createElement('button', { type: 'button', onClick: () => onSubmitted('00000000-0000-4000-8000-000000000020') }, 'mock common success'),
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
      name: '레퍼런스 분석 시작하기',
    })
    fireEvent.click(entrypoint)

    expect(mocks.push).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(entrypoint.getAttribute('aria-expanded')).toBe('true')
  })

  it('navigates to the canonical reference status query only after success', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 시작하기' }))
    fireEvent.click(screen.getByRole('button', { name: 'mock success' }))

    expect(mocks.push).toHaveBeenCalledWith('/reference?referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens the Common modal and navigates only after Common creation succeeds', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    const entrypoint = screen.getByRole('button', { name: '공통 분석 시작하기' })
    expect(entrypoint.hasAttribute('disabled')).toBe(false)
    fireEvent.click(entrypoint)

    expect(mocks.push).not.toHaveBeenCalled()
    expect(entrypoint.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('dialog', { name: '공통 분석 시작' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'mock common success' }))

    expect(mocks.push).toHaveBeenCalledWith('/reference?referenceIdeationId=00000000-0000-4000-8000-000000000020')
  })

  it('renders official platform cards', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    expect(screen.getByText('SUPPORTED PLATFORMS')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'YouTube Shorts' }).getAttribute('href')).toBe('https://www.youtube.com')
    expect(screen.getByRole('link', { name: 'Instagram Reels' }).getAttribute('href')).toBe('https://www.instagram.com')
    expect(screen.getByRole('link', { name: 'TikTok Shorts' }).getAttribute('href')).toBe('https://www.tiktok.com')
  })
})
