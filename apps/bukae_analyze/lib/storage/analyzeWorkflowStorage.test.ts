import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAnalyzeWorkflowStorage } from './analyzeWorkflowStorage'

class FakeStorage {
  private readonly values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }

  key(index: number): string | null {
    return Array.from(this.values.keys())[index] ?? null
  }
}

class FakeWindow {
  readonly localStorage = new FakeStorage()
  readonly sessionStorage = new FakeStorage()

  dispatchEvent(): boolean {
    return true
  }
}

describe('clearAnalyzeWorkflowStorage', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new FakeWindow())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('clears workflow local storage and analysis handoff session storage', () => {
    window.localStorage.setItem('bukae_analyze:reference-template:project-a', 'draft')
    window.localStorage.setItem('bukae_analyze:generation-request:project-a', 'generation')
    window.localStorage.setItem('bukae_analyze:follow-up-chat-history:project-a', 'chat')
    window.localStorage.setItem('bukae_analyze:workflow-step:project-a', 'generation')
    window.localStorage.setItem('unrelated:key', 'keep')
    window.sessionStorage.setItem('bukae_analyze:analysis-handoff:handoff-a', 'handoff')
    window.sessionStorage.setItem('unrelated:session', 'keep')

    clearAnalyzeWorkflowStorage()

    expect(window.localStorage.getItem('bukae_analyze:reference-template:project-a')).toBeNull()
    expect(window.localStorage.getItem('bukae_analyze:generation-request:project-a')).toBeNull()
    expect(window.localStorage.getItem('bukae_analyze:follow-up-chat-history:project-a')).toBeNull()
    expect(window.localStorage.getItem('bukae_analyze:workflow-step:project-a')).toBeNull()
    expect(window.localStorage.getItem('unrelated:key')).toBe('keep')
    expect(window.sessionStorage.getItem('bukae_analyze:analysis-handoff:handoff-a')).toBeNull()
    expect(window.sessionStorage.getItem('unrelated:session')).toBe('keep')
  })
})
