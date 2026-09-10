const SESSION_KEY = 'bukae.home-entrance.seen'
let seenInThisTab = false

export function hasSeenHomeEntrance(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === '1'
  } catch {
    return seenInThisTab
  }
}

export function markHomeEntranceSeen(): void {
  seenInThisTab = true
  try {
    window.sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    // Keep the in-memory flag when session storage is unavailable.
  }
}

export function clearHomeEntranceSeen(): void {
  seenInThisTab = false
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // The in-memory fallback has already been reset.
  }
}
