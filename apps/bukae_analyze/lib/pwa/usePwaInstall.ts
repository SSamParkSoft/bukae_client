'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type PwaPlatform = 'ios' | 'mac-safari' | 'android' | 'chromium' | 'unsupported'
export type PwaInstallResult = 'accepted' | 'dismissed' | 'unavailable' | 'failed'

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<unknown> | unknown
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type PwaInstallState = {
  isInstalled: boolean
  isSuppressed: boolean
  isReady: boolean
  canPrompt: boolean
  isPrompting: boolean
  platform: PwaPlatform
  requestInstall: () => Promise<PwaInstallResult>
  dismiss: () => void
}

const DISMISSED_UNTIL_KEY = 'bukae.pwa-install.dismissed-until'
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000

type StandaloneNavigator = Navigator & { standalone?: boolean }

const initialState: Omit<PwaInstallState, 'requestInstall' | 'dismiss'> = {
  isInstalled: false,
  isSuppressed: false,
  isReady: false,
  canPrompt: false,
  isPrompting: false,
  platform: 'unsupported',
}

function isIosNavigator(navigator: StandaloneNavigator) {
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function isSafariUserAgent(userAgent: string) {
  return (
    /Safari/i.test(userAgent) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS|Android/i.test(userAgent)
  )
}

export function detectPwaPlatform(navigator: StandaloneNavigator): PwaPlatform {
  if (isIosNavigator(navigator)) return 'ios'

  const userAgent = navigator.userAgent
  if (/Android/i.test(userAgent)) return 'android'
  if (navigator.platform.startsWith('Mac') && isSafariUserAgent(userAgent)) {
    return 'mac-safari'
  }
  if (/Chrome|Chromium|Edg|OPR/i.test(userAgent)) return 'chromium'

  return 'unsupported'
}

function isStandalone(navigator: StandaloneNavigator, windowObject: Window) {
  if (navigator.standalone === true) return true

  try {
    return windowObject.matchMedia('(display-mode: standalone)').matches
  } catch {
    return false
  }
}

function readDismissedUntil() {
  try {
    const value = window.localStorage.getItem(DISMISSED_UNTIL_KEY)
    const dismissedUntil = value === null ? 0 : Number(value)
    return Number.isFinite(dismissedUntil) && dismissedUntil > Date.now() ? dismissedUntil : 0
  } catch {
    return 0
  }
}

function persistDismissedUntil(dismissedUntil: number) {
  try {
    window.localStorage.setItem(DISMISSED_UNTIL_KEY, String(dismissedUntil))
  } catch {
    // A blocked or unavailable storage area should not prevent in-memory suppression.
  }
}

function getOutcome(value: unknown): 'accepted' | 'dismissed' | undefined {
  if (typeof value !== 'object' || value === null || !('outcome' in value)) return undefined
  const outcome = (value as { outcome?: unknown }).outcome
  return outcome === 'accepted' || outcome === 'dismissed' ? outcome : undefined
}

function canUseNativePrompt(platform: PwaPlatform, event: BeforeInstallPromptEvent | null) {
  return event !== null && (platform === 'android' || platform === 'chromium')
}

export function usePwaInstall(): PwaInstallState {
  const [state, setState] = useState(initialState)
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null)
  const promptingRef = useRef(false)
  const platformRef = useRef<PwaPlatform>('unsupported')
  const installedRef = useRef(false)
  const suppressedRef = useRef(false)
  const mountedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true

    const navigatorObject = window.navigator as StandaloneNavigator
    const platform = detectPwaPlatform(navigatorObject)
    const mediaQuery = safeMatchMedia(window)
    const appInstalledRef = { current: false }
    const updateCanPrompt = () => {
      if (!mountedRef.current) return
      setState((current) => ({
        ...current,
        canPrompt: canUseNativePrompt(platformRef.current, deferredPromptRef.current) &&
          !installedRef.current &&
          !suppressedRef.current &&
          !promptingRef.current,
      }))
    }
    const updateInstalled = () => {
      installedRef.current = appInstalledRef.current || isStandalone(navigatorObject, window)
      setState((current) => ({
        ...current,
        isInstalled: installedRef.current,
        canPrompt: canUseNativePrompt(platformRef.current, deferredPromptRef.current) &&
          !installedRef.current &&
          !suppressedRef.current &&
          !promptingRef.current,
      }))
    }

    platformRef.current = platform
    installedRef.current = isStandalone(navigatorObject, window)
    suppressedRef.current = readDismissedUntil() > 0

    const handleBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent
      event.preventDefault()
      deferredPromptRef.current = promptEvent
      updateCanPrompt()
    }
    const handleAppInstalled = () => {
      deferredPromptRef.current = null
      appInstalledRef.current = true
      installedRef.current = true
      setState((current) => ({ ...current, isInstalled: true, canPrompt: false }))
    }
    const handleDisplayModeChange = () => updateInstalled()

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    if (mediaQuery) {
      mediaQuery.addEventListener('change', handleDisplayModeChange)
    }

    setState({
      isInstalled: installedRef.current,
      isSuppressed: suppressedRef.current,
      isReady: true,
      canPrompt: false,
      isPrompting: false,
      platform,
    })

    return () => {
      mountedRef.current = false
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      if (mediaQuery) {
        mediaQuery.removeEventListener('change', handleDisplayModeChange)
      }
    }
  }, [])

  const requestInstall = useCallback(async (): Promise<PwaInstallResult> => {
    if (
      promptingRef.current ||
      installedRef.current ||
      suppressedRef.current ||
      !canUseNativePrompt(platformRef.current, deferredPromptRef.current)
    ) {
      return 'unavailable'
    }

    const promptEvent = deferredPromptRef.current
    if (!promptEvent) return 'unavailable'

    promptingRef.current = true
    deferredPromptRef.current = null
    if (mountedRef.current) {
      setState((current) => ({ ...current, canPrompt: false, isPrompting: true }))
    }

    try {
      const promptResult = await promptEvent.prompt()
      const outcome = getOutcome(promptResult) ??
        (promptEvent.userChoice ? getOutcome(await promptEvent.userChoice) : undefined)
      return outcome ?? 'dismissed'
    } catch {
      return 'failed'
    } finally {
      promptingRef.current = false
      if (mountedRef.current) {
        setState((current) => ({ ...current, isPrompting: false }))
      }
    }
  }, [])

  const dismiss = useCallback(() => {
    const dismissedUntil = Date.now() + DISMISS_COOLDOWN_MS
    suppressedRef.current = true
    persistDismissedUntil(dismissedUntil)
    if (mountedRef.current) {
      setState((current) => ({ ...current, isSuppressed: true, canPrompt: false }))
    }
  }, [])

  return { ...state, requestInstall, dismiss }
}

function safeMatchMedia(windowObject: Window) {
  try {
    return windowObject.matchMedia('(display-mode: standalone)')
  } catch {
    return null
  }
}
