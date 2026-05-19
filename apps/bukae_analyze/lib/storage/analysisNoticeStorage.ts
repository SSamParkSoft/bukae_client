const ANALYSIS_NOTICE_CONFIRMED_KEY = 'bukae_analyze:notice:analysis-stability:2026-05'
const CONFIRMED_VALUE = '1'

export function hasConfirmedAnalysisNotice(): boolean {
  if (typeof window === 'undefined') return true

  try {
    return window.localStorage.getItem(ANALYSIS_NOTICE_CONFIRMED_KEY) === CONFIRMED_VALUE
  } catch {
    return false
  }
}

export function confirmAnalysisNotice(): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(ANALYSIS_NOTICE_CONFIRMED_KEY, CONFIRMED_VALUE)
  } catch {
    return
  }
}
