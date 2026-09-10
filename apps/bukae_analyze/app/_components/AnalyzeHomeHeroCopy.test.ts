// @vitest-environment jsdom

import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnalyzeHomeHeroCopy } from './AnalyzeHomeHeroCopy'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('AnalyzeHomeHeroCopy', () => {
  it('renders the Bukae wordmark as the home heading', () => {
    render(createElement(AnalyzeHomeHeroCopy))

    expect(screen.getByRole('heading', { level: 1, name: 'bukae' })).toBeTruthy()
  })

  it('keeps the wordmark unchanged after the former animation delay', () => {
    vi.useFakeTimers()
    render(createElement(AnalyzeHomeHeroCopy))

    act(() => vi.advanceTimersByTime(2000))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('bukae')
    expect(screen.getByTestId('bukae-hero-wordmark').getAttribute('aria-label')).not.toBe('Browse')
  })
})
