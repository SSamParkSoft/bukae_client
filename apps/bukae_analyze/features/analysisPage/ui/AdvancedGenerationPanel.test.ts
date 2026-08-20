// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdvancedGenerationPanel } from './AdvancedGenerationPanel'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  createIdempotencyKey: vi.fn(),
  startDirectGeneration: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))

vi.mock('@/lib/services/advancedGenerations', () => ({
  createDirectBenchmarkIdempotencyKey: mocks.createIdempotencyKey,
  startDirectBenchmarkGeneration: mocks.startDirectGeneration,
}))

describe('AdvancedGenerationPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createIdempotencyKey.mockReturnValue('idempotency-a')
    mocks.startDirectGeneration.mockResolvedValue({
      generationRequestId: 'generation-a',
    })
  })

  it('does not expose the removed benchmark direct-generation entry point', () => {
    render(createElement(AdvancedGenerationPanel, {
      projectId: 'project-a',
      benchmarkAnalysisId: 'benchmark-a',
    }))

    expect(screen.queryByRole('button')).toBeNull()
    expect(mocks.startDirectGeneration).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})
