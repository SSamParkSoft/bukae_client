// @vitest-environment jsdom

import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnalysisConnections } from './AnalysisConnections'

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect

let resizeCallback: ResizeObserverCallback
const observe = vi.fn()
const disconnect = vi.fn()
let pendingFrame: FrameRequestCallback | undefined

beforeEach(() => {
  observe.mockReset()
  disconnect.mockReset()
  pendingFrame = undefined
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback
      }
      observe = observe
      disconnect = disconnect
    },
  )
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    pendingFrame = callback
    return 7
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const renderConnections = () =>
  render(
    <div className="analysis-layout">
      <div className="analysis-anchor" />
      <article className="analysis-row" />
      <article className="analysis-row" />
      <AnalysisConnections />
    </div>,
  )

const flushFrame = () => {
  const callback = pendingFrame
  pendingFrame = undefined
  act(() => callback?.(0))
}

describe('AnalysisConnections', () => {
  it('measures anchor and row midpoints in layout coordinates', () => {
    const { container } = renderConnections()
    const layout = container.querySelector<HTMLElement>('.analysis-layout')!
    const anchor = container.querySelector<HTMLElement>('.analysis-anchor')!
    const rows = container.querySelectorAll<HTMLElement>('.analysis-row')
    vi.spyOn(layout, 'getBoundingClientRect').mockReturnValue(rect(100, 50, 900, 500))
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect(180, 150, 180, 320))
    vi.spyOn(rows[0], 'getBoundingClientRect').mockReturnValue(rect(560, 90, 400, 100))
    vi.spyOn(rows[1], 'getBoundingClientRect').mockReturnValue(rect(560, 210, 400, 140))

    flushFrame()

    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('viewBox')).toBe('0 0 900 500')
    expect(svg.querySelectorAll('path')).toHaveLength(2)
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(
      'M 260 260 C 344 260, 400 90, 460 90',
    )
    expect(svg.querySelectorAll('circle')).toHaveLength(3)
  })

  it('remeasures resized rows and disconnects cleanly', () => {
    const { container, unmount } = renderConnections()
    const layout = container.querySelector<HTMLElement>('.analysis-layout')!
    const anchor = container.querySelector<HTMLElement>('.analysis-anchor')!
    const rows = container.querySelectorAll<HTMLElement>('.analysis-row')
    vi.spyOn(layout, 'getBoundingClientRect').mockReturnValue(rect(0, 0, 800, 400))
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(rect(100, 80, 160, 240))
    const firstRowRect = vi
      .spyOn(rows[0], 'getBoundingClientRect')
      .mockReturnValue(rect(420, 40, 320, 80))
    vi.spyOn(rows[1], 'getBoundingClientRect').mockReturnValue(rect(420, 160, 320, 100))
    flushFrame()

    expect(observe).toHaveBeenCalledTimes(4)
    firstRowRect.mockReturnValue(rect(420, 60, 320, 120))
    act(() => resizeCallback([], {} as ResizeObserver))
    flushFrame()
    expect(container.querySelector('path')?.getAttribute('d')).toContain('420 120')

    act(() => resizeCallback([], {} as ResizeObserver))
    unmount()
    expect(disconnect).toHaveBeenCalledOnce()
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(7)
  })
})
