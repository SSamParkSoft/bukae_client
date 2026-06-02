const GENERATION_REQUEST_STORAGE_PREFIX = 'bukae_analyze:generation-request:'

interface StoredGenerationRequest {
  generationRequestId: string
  briefVersionId: string | null
}

function getStorageKey(projectId: string): string {
  return `${GENERATION_REQUEST_STORAGE_PREFIX}${projectId}`
}

function parseStoredGenerationRequest(
  raw: string | null
): StoredGenerationRequest | null {
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as Partial<StoredGenerationRequest>
    if (typeof parsed.generationRequestId === 'string') {
      return {
        generationRequestId: parsed.generationRequestId,
        briefVersionId: typeof parsed.briefVersionId === 'string'
          ? parsed.briefVersionId
          : null,
      }
    }
  } catch {
    return {
      generationRequestId: raw,
      briefVersionId: null,
    }
  }

  return null
}

export function getStoredGenerationRequestId(
  projectId: string | null,
  briefVersionId: string | null = null
): string | null {
  if (!projectId || typeof window === 'undefined') return null

  try {
    const stored = parseStoredGenerationRequest(window.localStorage.getItem(getStorageKey(projectId)))
    if (!stored) return null
    if (briefVersionId && stored.briefVersionId !== briefVersionId) return null

    return stored.generationRequestId
  } catch {
    return null
  }
}

export function storeGenerationRequestId(
  projectId: string | null,
  generationRequestId: string | null,
  briefVersionId: string | null = null
): void {
  if (!projectId || !generationRequestId || typeof window === 'undefined') return

  try {
    const snapshot: StoredGenerationRequest = {
      generationRequestId,
      briefVersionId,
    }
    window.localStorage.setItem(getStorageKey(projectId), JSON.stringify(snapshot))
  } catch {
    return
  }
}

export function clearStoredGenerationRequestId(projectId: string | null): void {
  if (!projectId || typeof window === 'undefined') return

  try {
    window.localStorage.removeItem(getStorageKey(projectId))
  } catch {
    return
  }
}
