import type { ProjectPlatform } from '@/lib/types/domain/projectHistory'

const GENERATION_REQUEST_STORAGE_PREFIX = 'bukae_analyze:generation-request:'
const PROJECT_PLATFORM_STORAGE_PREFIX = 'bukae_analyze:project-platform:'

interface StoredGenerationRequest {
  generationRequestId: string
  briefVersionId: string | null
}

function getStorageKey(projectId: string): string {
  return `${GENERATION_REQUEST_STORAGE_PREFIX}${projectId}`
}

function getProjectPlatformStorageKey(projectId: string): string {
  return `${PROJECT_PLATFORM_STORAGE_PREFIX}${projectId}`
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

export function getStoredProjectPlatformType(projectId: string | null): ProjectPlatform | null {
  if (!projectId || typeof window === 'undefined') return null

  try {
    const value = window.localStorage.getItem(getProjectPlatformStorageKey(projectId))
    return value === 'INSTAGRAM' || value === 'YOUTUBE' || value === 'TIKTOK' ? value : null
  } catch {
    return null
  }
}

export function storeProjectPlatformType(
  projectId: string | null,
  platformType: ProjectPlatform | null
): void {
  if (!projectId || typeof window === 'undefined') return

  try {
    const key = getProjectPlatformStorageKey(projectId)
    if (platformType) {
      window.localStorage.setItem(key, platformType)
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    return
  }
}
