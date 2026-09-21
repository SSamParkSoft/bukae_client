// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const entry = vi.hoisted(() => ({ enter: vi.fn(), isPending: false }))
vi.mock('@/app/_components/HomeAudience', () => ({ useLandingEntry: () => entry }))

import { CTA } from './components'

beforeEach(() => {
  entry.enter.mockReset().mockResolvedValue(undefined)
  entry.isPending = false
})
afterEach(cleanup)

describe('landing CTA', () => {
  it.each([
    { small: true, label: '시작하기' },
    { small: false, label: '내 레퍼런스 분석하기' },
  ])('routes $label through shared landing entry', ({ small, label }) => {
    render(<CTA small={small} />)
    fireEvent.click(screen.getByRole('link', { name: label }))
    expect(entry.enter).toHaveBeenCalledOnce()
  })

  it('blocks another click while the shared entry check is pending', () => {
    entry.isPending = true
    render(<CTA />)
    const link = screen.getByRole('link', { name: '내 레퍼런스 분석하기' })
    fireEvent.click(link)
    expect(link.getAttribute('aria-busy')).toBe('true')
    expect(entry.enter).not.toHaveBeenCalled()
  })
})
