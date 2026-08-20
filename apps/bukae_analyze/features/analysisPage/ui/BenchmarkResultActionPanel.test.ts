// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BenchmarkResultActionPanel } from './BenchmarkResultActionPanel'

vi.mock('./AdvancedGenerationPanel', () => ({
  AdvancedGenerationPanel: () => createElement('button', { type: 'button' }, '고급 기능'),
}))

describe('BenchmarkResultActionPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('removes benchmark artifact and shooting-guide entry actions', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(createElement(BenchmarkResultActionPanel, {
      projectId: 'project-a',
      benchmarkAnalysisId: 'benchmark-a',
    }))

    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
