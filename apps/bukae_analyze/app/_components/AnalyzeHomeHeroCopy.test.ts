// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ reducedMotion: false }))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => createElement('span', null, children),
  motion: {
    p: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('p', props, children),
    span: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('span', props, children),
  },
  useReducedMotion: () => mocks.reducedMotion,
}))

import { AnalyzeHomeHeroCopy } from './AnalyzeHomeHeroCopy'

afterEach(() => {
  cleanup()
  mocks.reducedMotion = false
  vi.useRealTimers()
})

describe('AnalyzeHomeHeroCopy', () => {
  it('renders the initial BUKAE wordmark and Browse copy', () => {
    render(createElement(AnalyzeHomeHeroCopy))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('bukae')
    expect(screen.getByTestId('bukae-hero-wordmark').className).toContain('text-[clamp(30px,10vw,44px)]')
  })

  it('expands the matching letter after the base hold', () => {
    vi.useFakeTimers()
    render(createElement(AnalyzeHomeHeroCopy))

    act(() => vi.advanceTimersByTime(1800))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('Browseukae')
    expect(screen.getByTestId('bukae-hero-wordmark').children[0].className).toContain('text-highlight')
    expect(screen.getByTestId('bukae-hero-wordmark').children[0].className).toContain('font-semibold')
    expect(screen.getByTestId('bukae-hero-wordmark').children[0].className).toContain('mr-[0.16em]')
  })

  it('expands K for Keen after Browse and Understand', () => {
    vi.useFakeTimers()
    render(createElement(AnalyzeHomeHeroCopy))

    act(() => vi.advanceTimersByTime(14600))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('buKeenae')
  })

  it('keeps the initial state when reduced motion is preferred', () => {
    mocks.reducedMotion = true
    render(createElement(AnalyzeHomeHeroCopy))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('bukae')
  })
})
