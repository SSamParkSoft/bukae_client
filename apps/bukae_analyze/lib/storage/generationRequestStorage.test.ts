import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearStoredGenerationRequestId,
  getStoredGenerationRequestId,
  storeGenerationRequestId,
} from './generationRequestStorage'

class FakeLocalStorage {
  private readonly values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }
}

class FakeWindow {
  readonly localStorage = new FakeLocalStorage()
}

describe('generationRequestStorage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new FakeWindow())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('stores generation request by project id', () => {
    storeGenerationRequestId('project-a', 'generation-a', 'brief-a')
    storeGenerationRequestId('project-b', 'generation-b', 'brief-b')

    expect(getStoredGenerationRequestId('project-a')).toBe('generation-a')
    expect(getStoredGenerationRequestId('project-b')).toBe('generation-b')
  })

  it('returns stored generation only when briefVersionId matches', () => {
    storeGenerationRequestId('project-a', 'generation-a', 'brief-a')

    expect(getStoredGenerationRequestId('project-a', 'brief-a')).toBe('generation-a')
    expect(getStoredGenerationRequestId('project-a', 'brief-b')).toBeNull()
  })

  it('ignores empty identifiers', () => {
    storeGenerationRequestId(null, 'generation-a')
    storeGenerationRequestId('project-a', null)

    expect(getStoredGenerationRequestId('project-a')).toBeNull()
  })

  it('clears generation request by project id', () => {
    storeGenerationRequestId('project-a', 'generation-a', 'brief-a')

    clearStoredGenerationRequestId('project-a')

    expect(getStoredGenerationRequestId('project-a')).toBeNull()
  })
})
