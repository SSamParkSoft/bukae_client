// @vitest-environment jsdom

import { createElement, useState, type ComponentProps } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmbedLoadQueue } from '../lib/embedLoadQueue'
import { useViewportEmbed } from './useViewportEmbed'

type ObserverEntry = { isIntersecting: boolean }

class ControlledIntersectionObserver {
  static instances: ControlledIntersectionObserver[] = []
  readonly observed: Element[] = []
  readonly root: Element | null
  readonly rootMargin: string
  private readonly callback: (entries: ObserverEntry[]) => void
  disconnected = false

  constructor(callback: (entries: ObserverEntry[]) => void, options?: { root?: Element | null; rootMargin?: string }) {
    this.callback = callback
    this.root = options?.root ?? null
    this.rootMargin = options?.rootMargin ?? ''
    ControlledIntersectionObserver.instances.push(this)
  }

  observe(element: Element) { this.observed.push(element) }
  disconnect() { this.disconnected = true }
  trigger(isIntersecting: boolean) { this.callback([{ isIntersecting }]) }
}

type HarnessProps = ComponentProps<'div'> & {
  embedUrl?: string | null
  retainLoadedOnDesktop?: boolean
  queue?: ReturnType<typeof createEmbedLoadQueue>
}

function Harness({ embedUrl = 'https://example.com/embed', retainLoadedOnDesktop = false, queue: queueProp, ...props }: HarnessProps) {
  const [defaultQueue] = useState(() => createEmbedLoadQueue())
  const { containerRef, frame, status } = useViewportEmbed(embedUrl, queueProp ?? defaultQueue, { retainLoadedOnDesktop })
  return createElement('div', { ...props, ref: containerRef }, [
    createElement('span', { key: 'status', 'data-testid': 'status' }, status),
    frame ? createElement('iframe', { key: frame.url, title: 'embed', src: frame.url, onLoad: frame.complete, onError: frame.fail }) : null,
  ])
}

function desktopMatchMedia(matches = true) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  return {
    matches,
    media: '(min-width: 1024px) and (hover: hover) and (pointer: fine)',
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => listeners.delete(listener),
    addListener: (listener: (event: MediaQueryListEvent) => void) => listeners.add(listener),
    removeListener: (listener: (event: MediaQueryListEvent) => void) => listeners.delete(listener),
    dispatch(matchesNext: boolean) {
      this.matches = matchesNext
      for (const listener of listeners) listener({ matches: matchesNext } as MediaQueryListEvent)
    },
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  ControlledIntersectionObserver.instances = []
})

describe('useViewportEmbed', () => {
  it('does not start a load from the retention observer alone', () => {
    vi.stubGlobal('IntersectionObserver', ControlledIntersectionObserver)
    vi.stubGlobal('matchMedia', () => desktopMatchMedia())
    const root = document.createElement('main')
    root.setAttribute('data-embed-scroll-root', 'true')
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 800 })
    document.body.append(root)
    render(createElement(Harness, { retainLoadedOnDesktop: true }), { container: root })
    const nearObserver = ControlledIntersectionObserver.instances[0]
    const retentionObserver = ControlledIntersectionObserver.instances[1]

    expect(nearObserver?.rootMargin).toBe('200px 0px')
    expect(retentionObserver?.rootMargin).toBe('2400px 0px')
    act(() => retentionObserver?.trigger(true))
    expect(screen.getByTestId('status').textContent).toBe('idle')
    expect(screen.queryByTitle('embed')).toBeNull()

    act(() => nearObserver?.trigger(true))
    expect(screen.getByTitle('embed')).toBeTruthy()
  })

  it('retains a ready desktop frame near exit and reuses the same iframe', () => {
    vi.stubGlobal('IntersectionObserver', ControlledIntersectionObserver)
    vi.stubGlobal('matchMedia', () => desktopMatchMedia())
    render(createElement('main', null, createElement(Harness, { retainLoadedOnDesktop: true })))
    const [nearObserver] = ControlledIntersectionObserver.instances

    act(() => nearObserver?.trigger(true))
    const iframe = screen.getByTitle('embed')
    fireEvent.load(iframe)
    act(() => nearObserver?.trigger(false))
    expect(screen.getByTitle('embed')).toBe(iframe)
    expect(screen.getByTestId('status').textContent).toBe('ready')

    act(() => nearObserver?.trigger(true))
    expect(screen.getByTitle('embed')).toBe(iframe)
  })

  it.each(['near-first', 'far-first'] as const)('clears a retained frame at the far boundary and reloads after reentry (%s)', (order) => {
    vi.stubGlobal('IntersectionObserver', ControlledIntersectionObserver)
    vi.stubGlobal('matchMedia', () => desktopMatchMedia())
    render(createElement('main', null, createElement(Harness, { retainLoadedOnDesktop: true })))
    const [nearObserver, retentionObserver] = ControlledIntersectionObserver.instances

    act(() => nearObserver?.trigger(true))
    const firstIframe = screen.getByTitle('embed')
    fireEvent.load(firstIframe)
    if (order === 'near-first') {
      act(() => nearObserver?.trigger(false))
      act(() => retentionObserver?.trigger(false))
    } else {
      act(() => retentionObserver?.trigger(false))
      act(() => nearObserver?.trigger(false))
    }
    expect(screen.queryByTitle('embed')).toBeNull()
    expect(screen.getByTestId('status').textContent).toBe('idle')

    act(() => nearObserver?.trigger(true))
    expect(screen.getByTitle('embed')).not.toBe(firstIframe)
  })

  it('cancels queued and loading work when leaving the near range', () => {
    vi.stubGlobal('IntersectionObserver', ControlledIntersectionObserver)
    vi.stubGlobal('matchMedia', () => desktopMatchMedia())
    const cancelQueued = vi.fn()
    const queuedQueue = { enqueue: vi.fn(() => cancelQueued) }
    const queued = render(createElement('main', null, createElement(Harness, { retainLoadedOnDesktop: true, queue: queuedQueue as ReturnType<typeof createEmbedLoadQueue> })))
    const [queuedObserver] = ControlledIntersectionObserver.instances
    act(() => queuedObserver?.trigger(true))
    act(() => queuedObserver?.trigger(false))
    expect(cancelQueued).toHaveBeenCalledOnce()
    queued.unmount()

    ControlledIntersectionObserver.instances = []
    const cancelLoading = vi.fn()
    const loadingQueue = { enqueue: vi.fn((start: (finish: () => void) => void) => { start(vi.fn()); return cancelLoading }) }
    render(createElement('main', null, createElement(Harness, { retainLoadedOnDesktop: true, queue: loadingQueue as ReturnType<typeof createEmbedLoadQueue> })))
    const [loadingObserver] = ControlledIntersectionObserver.instances
    act(() => loadingObserver?.trigger(true))
    expect(screen.getByTitle('embed')).toBeTruthy()
    act(() => loadingObserver?.trigger(false))
    expect(cancelLoading).toHaveBeenCalledOnce()
    expect(screen.queryByTitle('embed')).toBeNull()
  })

  it('keeps the default behavior without desktop retention and cleans up observers', () => {
    vi.stubGlobal('IntersectionObserver', ControlledIntersectionObserver)
    vi.stubGlobal('matchMedia', undefined)
    const view = render(createElement('main', null, createElement(Harness)))
    const [nearObserver] = ControlledIntersectionObserver.instances

    act(() => nearObserver?.trigger(true))
    const iframe = screen.getByTitle('embed')
    fireEvent.load(iframe)
    act(() => nearObserver?.trigger(false))
    expect(screen.queryByTitle('embed')).toBeNull()
    act(() => nearObserver?.trigger(true))
    expect(screen.getByTitle('embed')).not.toBe(iframe)

    view.unmount()
    expect(nearObserver?.disconnected).toBe(true)
  })
})
