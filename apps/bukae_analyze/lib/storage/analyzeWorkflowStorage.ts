import { clearFeedbackPromptDismissals } from './feedbackPromptStorage'

const ANALYZE_WORKFLOW_STORAGE_PREFIXES = [
  'bukae_analyze:planning-setup:',
  'bukae_analyze:pt1-planning:',
  'bukae_analyze:follow-up-chat-history:',
  'bukae_analyze:generation-request:',
  'bukae_analyze:scene-transcripts:',
  'bukae_analyze:reference-template:',
  'bukae_analyze:workflow-step:',
] as const

function clearStorageByPrefixes(storage: Storage, prefixes: readonly string[]): void {
  const keysToRemove: string[] = []
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (key && prefixes.some((prefix) => key.startsWith(prefix))) keysToRemove.push(key)
  }
  keysToRemove.forEach((key) => storage.removeItem(key))
}

export function clearAnalyzeWorkflowStorage(): void {
  if (typeof window === 'undefined') return

  try {
    clearStorageByPrefixes(window.localStorage, ANALYZE_WORKFLOW_STORAGE_PREFIXES)
  } catch {
    // Storage access can be disabled by the browser.
  }
  try {
    clearStorageByPrefixes(window.sessionStorage, ['bukae_analyze:analysis-handoff:'])
  } catch {
    // Local and session storage may have independent access restrictions.
  }
  clearFeedbackPromptDismissals()
}
