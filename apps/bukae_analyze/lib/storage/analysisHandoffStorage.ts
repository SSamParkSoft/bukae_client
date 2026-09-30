const ANALYSIS_HANDOFF_STORAGE_PREFIX = 'bukae_analyze:analysis-handoff:'

export function clearStoredAnalysisHandoffs(): void {
  if (typeof window === 'undefined') return

  try {
    const keysToRemove: string[] = []

    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index)
      if (key?.startsWith(ANALYSIS_HANDOFF_STORAGE_PREFIX)) {
        keysToRemove.push(key)
      }
    }

    keysToRemove.forEach((key) => {
      window.sessionStorage.removeItem(key)
    })
  } catch {
    return
  }
}
