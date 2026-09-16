// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  prefetch: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, prefetch: mocks.prefetch }),
}))

vi.mock('@/features/referenceIntelligence/ui/ReferenceIntelligencePage', () => ({
  ReferenceIntelligencePage: () => null,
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
      { role: 'dialog', 'aria-modal': 'true', 'aria-label': '기획 인사이트' },
      createElement('button', { type: 'button', onClick: () => onSubmitted('00000000-0000-4000-8000-000000000020') }, 'mock common success'),
    )
    : null,
}))

import { AnalyzeHomeBenchmarkSubmission } from './AnalyzeHomeBenchmarkSubmission'

afterEach(() => {
  cleanup()
  mocks.push.mockReset()
  mocks.prefetch.mockReset()
})

describe('AnalyzeHomeBenchmarkSubmission', () => {
  it('opens the modal without navigating immediately', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    expect(mocks.prefetch).not.toHaveBeenCalled()

    const entrypoint = screen.getByRole('button', {
      name: '레퍼런스 분석',
    })
    fireEvent.click(entrypoint)

    expect(mocks.push).not.toHaveBeenCalled()
    expect(mocks.prefetch).toHaveBeenCalledWith('/reference')
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(entrypoint.getAttribute('aria-expanded')).toBe('true')
  })

  it('navigates to the canonical reference status query only after success', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석' }))
    fireEvent.click(screen.getByRole('button', { name: 'mock success' }))

    expect(mocks.push).toHaveBeenCalledWith('/reference?referenceAnalysisId=00000000-0000-4000-8000-000000000010')
    expect(screen.queryByRole('button', { name: 'mock success' })).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('분석 화면으로 이동하고 있어요.')
    expect(screen.getByRole('dialog', { name: '분석 화면으로 이동' }).getAttribute('aria-busy')).toBe('true')
  })

  it('opens the Common modal and navigates only after Common creation succeeds', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    const entrypoint = screen.getByRole('button', { name: '기획 인사이트' })
    expect(entrypoint.hasAttribute('disabled')).toBe(false)
    fireEvent.click(entrypoint)

    expect(mocks.push).not.toHaveBeenCalled()
    expect(mocks.prefetch).toHaveBeenCalledWith('/reference')
    expect(entrypoint.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('dialog', { name: '기획 인사이트' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'mock common success' }))

    expect(mocks.push).toHaveBeenCalledWith('/reference?referenceIdeationId=00000000-0000-4000-8000-000000000020')
    expect(screen.getByRole('status').textContent).toContain('분석 화면으로 이동하고 있어요.')
    expect(screen.queryByRole('button', { name: 'mock common success' })).toBeNull()
  })

  it('renders official platform cards', () => {
    render(createElement(AnalyzeHomeBenchmarkSubmission))

    expect(screen.getByText('SUPPORTED PLATFORMS')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'YouTube Shorts' }).getAttribute('href')).toBe('https://www.youtube.com')
    expect(screen.getByRole('link', { name: 'Instagram Reels' }).getAttribute('href')).toBe('https://www.instagram.com')
    const tiktok = screen.getByRole('link', { name: 'TikTok Shorts' })
    expect(tiktok.getAttribute('href')).toBe('https://www.tiktok.com')
    expect(tiktok.className).toContain('hover:border-highlight/50')
    expect(screen.queryByText('일시 중단')).toBeNull()
  })
})
