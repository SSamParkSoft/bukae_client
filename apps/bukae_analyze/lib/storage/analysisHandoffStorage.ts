import type { ProjectPlatform } from '@/lib/types/domain/projectHistory'

const ANALYSIS_HANDOFF_STORAGE_PREFIX = 'bukae_analyze:analysis-handoff:'

export interface AnalysisHandoffPayload {
  sourceUrl: string
  platformType: ProjectPlatform
  createdAt: number
}

function getStorageKey(handoffId: string): string {
  return `${ANALYSIS_HANDOFF_STORAGE_PREFIX}${handoffId}`
}

function createHandoffId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function createAnalysisHandoff(sourceUrl: string, platformType: ProjectPlatform): string | null {
  if (typeof window === 'undefined') return null

  try {
    const handoffId = createHandoffId()
    const payload: AnalysisHandoffPayload = {
      sourceUrl,
      platformType,
      createdAt: Date.now(),
    }
    window.sessionStorage.setItem(getStorageKey(handoffId), JSON.stringify(payload))
    return handoffId
  } catch {
    return null
  }
}

export function getAnalysisHandoff(handoffId: string | null): AnalysisHandoffPayload | null {
  if (!handoffId || typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(getStorageKey(handoffId))
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<AnalysisHandoffPayload>
    if (
      typeof parsed.sourceUrl !== 'string' ||
      (parsed.platformType !== 'INSTAGRAM' && parsed.platformType !== 'YOUTUBE' && parsed.platformType !== 'TIKTOK') ||
      typeof parsed.createdAt !== 'number'
    ) {
      return null
    }

    return {
      sourceUrl: parsed.sourceUrl,
      platformType: parsed.platformType,
      createdAt: parsed.createdAt,
    }
  } catch {
    return null
  }
}

export function clearAnalysisHandoff(handoffId: string | null): void {
  if (!handoffId || typeof window === 'undefined') return

  try {
    window.sessionStorage.removeItem(getStorageKey(handoffId))
  } catch {
    return
  }
}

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
