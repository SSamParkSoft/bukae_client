// @vitest-environment jsdom

import { createElement } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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

  it('serializes only the approved benchmark source and opens direct output', async () => {
    render(createElement(AdvancedGenerationPanel, {
      projectId: 'project-a',
      benchmarkAnalysisId: 'benchmark-a',
    }))

    fireEvent.click(screen.getByRole('button', { name: '고급 기능' }))
    fireEvent.click(screen.getByRole('button', { name: '촬영가이드 생성하기' }))

    await waitFor(() => expect(mocks.startDirectGeneration).toHaveBeenCalledWith(
      'project-a',
      {
        sourceType: 'BENCHMARK',
        benchmarkAnalysisId: 'benchmark-a',
        outputProfile: 'SHOOTING_GUIDE_SCRIPT_V1',
      },
      'idempotency-a'
    ))
    expect(mocks.replace).toHaveBeenCalledWith(
      '/shooting-guide?directGeneration=1&projectId=project-a&generationRequestId=generation-a'
    )
  })
})
