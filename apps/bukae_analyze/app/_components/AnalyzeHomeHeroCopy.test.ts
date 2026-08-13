// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ reducedMotion: false }))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => createElement('span', null, children),
  motion: {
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

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BUKAE')
    expect(screen.getByText('레퍼런스를 찾고')).toBeTruthy()
  })

  it('expands the matching letter after the base hold', () => {
    vi.useFakeTimers()
    render(createElement(AnalyzeHomeHeroCopy))

    act(() => vi.advanceTimersByTime(1000))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BrowseUKAE')
    expect(screen.getByText('레퍼런스를 찾고')).toBeTruthy()
  })

  it('expands K and A together for Knowledge into Action', () => {
    vi.useFakeTimers()
    render(createElement(AnalyzeHomeHeroCopy))

    act(() => vi.advanceTimersByTime(6000))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BUKnowledge into ActionE')
    expect(screen.getByText('지식을 제작 행동으로 옮기고')).toBeTruthy()
  })

  it('keeps the initial state when reduced motion is preferred', () => {
    mocks.reducedMotion = true
    render(createElement(AnalyzeHomeHeroCopy))

    expect(screen.getByTestId('bukae-hero-wordmark').textContent).toBe('BUKAE')
    expect(screen.getByText('레퍼런스를 찾고')).toBeTruthy()
  })
})
