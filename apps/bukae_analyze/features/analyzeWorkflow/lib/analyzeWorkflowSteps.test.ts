import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { storeGenerationRequestId } from '@/lib/storage/generationRequestStorage'
import {
  buildAnalyzeWorkflowStepPath,
  getAnalyzeWorkflowStepIndex,
} from './analyzeWorkflowSteps'

class FakeLocalStorage {
  private readonly values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

class FakeWindow {
  readonly localStorage = new FakeLocalStorage()
}

describe('analyzeWorkflowSteps', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new FakeWindow())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('builds step path with project id', () => {
    expect(buildAnalyzeWorkflowStepPath('/ai-planning', {
      projectId: 'project-a',
    })).toBe('/ai-planning?projectId=project-a')
  })

  it('uses explicit generationRequestId before stored shooting guide id', () => {
    storeGenerationRequestId('project-a', 'stored-generation-id')

    expect(buildAnalyzeWorkflowStepPath('/shooting-guide', {
      projectId: 'project-a',
      generationRequestId: 'explicit-generation-id',
    })).toBe('/shooting-guide?projectId=project-a&generationRequestId=explicit-generation-id')
  })

  it('preserves history review mode in step paths', () => {
    expect(buildAnalyzeWorkflowStepPath('/analysis', {
      projectId: 'project-a',
      generationRequestId: 'generation-a',
      mode: 'history',
    })).toBe('/analysis?projectId=project-a&generationRequestId=generation-a&mode=history')
  })

  it('fills shooting guide path from stored generationRequestId', () => {
    storeGenerationRequestId('project-a', 'stored-generation-id')

    expect(buildAnalyzeWorkflowStepPath('/shooting-guide', {
      projectId: 'project-a',
    })).toBe('/shooting-guide?projectId=project-a&generationRequestId=stored-generation-id')
  })

  it('resolves workflow step index from pathname', () => {
    expect(getAnalyzeWorkflowStepIndex('/analysis')).toBe(0)
    expect(getAnalyzeWorkflowStepIndex('/planning-setup')).toBe(1)
    expect(getAnalyzeWorkflowStepIndex('/ai-planning?mode=chatbot')).toBe(2)
    expect(getAnalyzeWorkflowStepIndex('/shooting-guide')).toBe(3)
  })
})
