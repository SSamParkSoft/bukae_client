import type { SceneTranscriptsResult, SceneTranscriptItem } from '@/lib/types/domain'

const STORAGE_PREFIX = 'bukae_analyze:scene-transcripts:'
const STORAGE_VERSION = 1

interface StoredSceneTranscripts {
  version: typeof STORAGE_VERSION
  projectId: string
  savedAt: string
  data: SceneTranscriptsResult
}

function getStorageKey(projectId: string): string {
  return `${STORAGE_PREFIX}${projectId}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isSceneTranscriptItem(value: unknown): value is SceneTranscriptItem {
  return isRecord(value) && typeof value.sceneNumber === 'number'
}

function parseStored(value: unknown, projectId: string): SceneTranscriptsResult | null {
  if (!isRecord(value)) return null
  if (value.version !== STORAGE_VERSION) return null
  if (value.projectId !== projectId) return null
  if (!isRecord(value.data)) return null

  const data = value.data
  if (typeof data.available !== 'boolean') return null
  if (typeof data.sceneCount !== 'number') return null
  if (typeof data.totalDurationSec !== 'number') return null
  if (!Array.isArray(data.scenes)) return null
  if (!data.scenes.every(isSceneTranscriptItem)) return null

  return data as unknown as SceneTranscriptsResult
}

export function getStoredSceneTranscripts(projectId: string): SceneTranscriptsResult | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(getStorageKey(projectId))
    if (!raw) return null
    return parseStored(JSON.parse(raw), projectId)
  } catch {
    return null
  }
}

export function storeSceneTranscripts(projectId: string, data: SceneTranscriptsResult): void {
  if (typeof window === 'undefined') return

  try {
    const snapshot: StoredSceneTranscripts = {
      version: STORAGE_VERSION,
      projectId,
      savedAt: new Date().toISOString(),
      data,
    }
    window.localStorage.setItem(getStorageKey(projectId), JSON.stringify(snapshot))
  } catch {
    return
  }
}

export function clearStoredSceneTranscripts(projectId: string): void {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.removeItem(getStorageKey(projectId))
  } catch {
    return
  }
}
