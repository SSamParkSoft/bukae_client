// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { detectPwaPlatform, usePwaInstall } from './usePwaInstall'

type MatchMediaMock = MediaQueryList & { dispatch: (matches: boolean) => void }
type MatchMediaListener = (this: MediaQueryList, event: MediaQueryListEvent) => unknown

const originalUserAgent = navigator.userAgent
const originalPlatform = navigator.platform
const originalMaxTouchPoints = navigator.maxTouchPoints

function setNavigator({
  userAgent = originalUserAgent,
  platform = originalPlatform,
  maxTouchPoints = originalMaxTouchPoints,
}: Partial<{ userAgent: string; platform: string; maxTouchPoints: number }> = {}) {
  Object.defineProperty(navigator, 'userAgent', { configurable: true, value: userAgent })
  Object.defineProperty(navigator, 'platform', { configurable: true, value: platform })
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: maxTouchPoints })
}

function createMatchMedia(initialMatches = false) {
  let matches = initialMatches
  const listeners = new Set<EventListenerOrEventListenerObject>()
  const legacyListeners = new Set<MatchMediaListener>()
  const mediaQuery: MatchMediaMock = {
    get matches() {
      return matches
    },
    media: '(display-mode: standalone)',
    onchange: null,
    addEventListener: (_type: string, listener: EventListenerOrEventListenerObject | null) => {
      if (listener) listeners.add(listener)
    },
    removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject | null) => {
      if (listener) listeners.delete(listener)
    },
    addListener: (listener: MatchMediaListener | null) => {
      if (listener) legacyListeners.add(listener)
    },
    removeListener: (listener: MatchMediaListener | null) => {
      if (listener) legacyListeners.delete(listener)
    },
    dispatchEvent: (event: Event) => {
      listeners.forEach((listener) => {
        if (typeof listener === 'function') listener(event)
        else listener.handleEvent(event)
      })
      return true
    },
    dispatch(nextMatches: boolean) {
      matches = nextMatches
      const event = Object.assign(new Event('change'), {
        matches,
        media: '(display-mode: standalone)',
      })
      this.dispatchEvent(event)
      legacyListeners.forEach((listener) => listener.call(this, event))
      this.onchange?.call(this, event)
    },
  }

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn(() => mediaQuery),
  })
  return mediaQuery
}

function createPromptEvent({
  prompt,
  userChoice,
}: {
  prompt: () => Promise<unknown> | unknown
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>
}) {
  const event = new Event('beforeinstallprompt', { cancelable: true })
  Object.defineProperties(event, {
    prompt: { configurable: true, value: prompt },
    userChoice: { configurable: true, value: userChoice },
  })
  return event
}

function dispatchPromptEvent(event: Event) {
  act(() => {
    window.dispatchEvent(event)
  })
}

describe('usePwaInstall', () => {
  beforeEach(() => {
    localStorage.clear()
    setNavigator()
    vi.restoreAllMocks()
    createMatchMedia()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    setNavigator()
  })

  it('waits for effect initialization and detects standalone mode', async () => {
    const mediaQuery = createMatchMedia(true)
    const { result } = renderHook(() => usePwaInstall())

    await waitFor(() => expect(result.current.isReady).toBe(true))
    expect(result.current.isInstalled).toBe(true)
    expect(result.current.platform).toBe('unsupported')

    act(() => mediaQuery.dispatch(false))
    expect(result.current.isInstalled).toBe(false)
  })

  it('captures the prompt event and returns an accepted choice', async () => {
    setNavigator({
      userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36',
      platform: 'Linux x86_64',
    })
    const prompt = vi.fn(() => undefined)
    const userChoice = Promise.resolve({ outcome: 'accepted' as const })
    const event = createPromptEvent({ prompt, userChoice })
    const { result } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    dispatchPromptEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(result.current.canPrompt).toBe(true)

    let request: Promise<string>
    act(() => {
      request = result.current.requestInstall()
      expect(prompt).toHaveBeenCalledTimes(1)
    })
    await expect(request!).resolves.toBe('accepted')
    expect(result.current.canPrompt).toBe(false)
  })

  it('uses the prompt result and consumes the event after dismissal', async () => {
    setNavigator({ userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' })
    const prompt = vi.fn(() => Promise.resolve({ outcome: 'dismissed' as const }))
    const { result } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    dispatchPromptEvent(createPromptEvent({ prompt }))
    await expect(result.current.requestInstall()).resolves.toBe('dismissed')
    expect(prompt).toHaveBeenCalledTimes(1)
    await expect(result.current.requestInstall()).resolves.toBe('unavailable')
  })

  it('marks the app installed and clears a captured prompt on appinstalled', async () => {
    setNavigator({ userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' })
    const mediaQuery = createMatchMedia()
    const prompt = vi.fn()
    const { result } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    dispatchPromptEvent(createPromptEvent({ prompt }))
    expect(result.current.canPrompt).toBe(true)
    act(() => {
      window.dispatchEvent(new Event('appinstalled'))
    })

    expect(result.current.isInstalled).toBe(true)
    expect(result.current.canPrompt).toBe(false)
    act(() => mediaQuery.dispatch(false))
    expect(result.current.isInstalled).toBe(true)
    await expect(result.current.requestInstall()).resolves.toBe('unavailable')
    expect(prompt).not.toHaveBeenCalled()
  })

  it('guards concurrent prompts and reports prompt failures', async () => {
    setNavigator({ userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' })
    let rejectPrompt!: (error: Error) => void
    const prompt = vi.fn(() => new Promise((_, reject) => {
      rejectPrompt = reject
    }))
    const { result } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(result.current.isReady).toBe(true))
    dispatchPromptEvent(createPromptEvent({ prompt }))

    const first = result.current.requestInstall()
    await expect(result.current.requestInstall()).resolves.toBe('unavailable')
    rejectPrompt(new Error('prompt failed'))
    await expect(first).resolves.toBe('failed')
    expect(result.current.isPrompting).toBe(false)
  })

  it('suppresses install for seven days and survives storage errors in memory', async () => {
    setNavigator({ userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' })
    vi.spyOn(Date, 'now').mockReturnValue(1_000)
    localStorage.setItem('bukae.pwa-install.dismissed-until', String(8 * 24 * 60 * 60 * 1000))
    const suppressed = renderHook(() => usePwaInstall())
    await waitFor(() => expect(suppressed.result.current.isReady).toBe(true))
    expect(suppressed.result.current.isSuppressed).toBe(true)
    dispatchPromptEvent(createPromptEvent({ prompt: vi.fn() }))
    expect(suppressed.result.current.canPrompt).toBe(true)
    suppressed.unmount()

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    const { result } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(result.current.isReady).toBe(true))
    act(() => {
      expect(() => result.current.dismiss()).not.toThrow()
    })
    await waitFor(() => expect(result.current.isSuppressed).toBe(true))
  })

  it('allows an explicit install after the automatic promotion is dismissed', async () => {
    setNavigator({ userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' })
    const prompt = vi.fn(() => Promise.resolve({ outcome: 'accepted' as const }))
    const { result } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(result.current.isReady).toBe(true))

    dispatchPromptEvent(createPromptEvent({ prompt }))
    expect(result.current.canPrompt).toBe(true)

    act(() => result.current.dismiss())
    expect(result.current.isSuppressed).toBe(true)
    expect(result.current.canPrompt).toBe(true)

    await expect(result.current.requestInstall()).resolves.toBe('accepted')
    expect(prompt).toHaveBeenCalledOnce()
  })

  it.each([
    ['iPhone Safari', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1', 'iPhone', 5, 'ios-safari'],
    ['iPhone Chrome', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/140.0.0.0 Mobile/15E148 Safari/604.1', 'iPhone', 5, 'ios'],
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 0, 'ios'],
    ['iPadOS desktop', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel', 5, 'ios-safari'],
    ['macOS Safari', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel', 0, 'mac-safari'],
    ['Android Firefox', 'Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 'Linux armv8l', 5, 'android'],
    ['desktop Edge', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/140.0.0.0', 'Win32', 0, 'chromium'],
    ['desktop Firefox', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Win32', 0, 'unsupported'],
  ])('detects %s as %s', (_name, userAgent, platform, maxTouchPoints, expected) => {
    expect(detectPwaPlatform({ userAgent, platform, maxTouchPoints } as Navigator)).toBe(expected)
  })

  it('removes prompt, install, and display mode listeners on unmount', async () => {
    setNavigator({ userAgent: 'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36' })
    const mediaQuery = createMatchMedia()
    const removeWindowListener = vi.spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => usePwaInstall())
    await waitFor(() => expect(removeWindowListener).not.toHaveBeenCalledWith('appinstalled', expect.anything()))

    unmount()
    expect(removeWindowListener).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function))
    expect(removeWindowListener).toHaveBeenCalledWith('appinstalled', expect.any(Function))
    mediaQuery.dispatch(true)
  })
})
