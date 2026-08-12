import { describe, expect, it, vi } from 'vitest'
import { startDirectBenchmarkGenerationWithFetcher } from './advancedGenerations'

vi.mock('./mappers', () => ({
  mapGeneration: (value: unknown) => value,
}))

vi.mock('@/lib/monitoring/sentry', () => ({
  captureAppError: vi.fn(),
  classifyApiError: vi.fn(() => 'unknown'),
  getErrorStatus: vi.fn(() => null),
}))

describe('startDirectBenchmarkGenerationWithFetcher', () => {
  it('sends the benchmark DTO and idempotency key through the existing project route', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      generationRequestId: 'generation-a',
      generationStatus: 'QUEUED',
    }), { status: 200 }))

    await startDirectBenchmarkGenerationWithFetcher(
      fetcher,
      'project-a',
      {
        sourceType: 'BENCHMARK',
        benchmarkAnalysisId: 'benchmark-a',
        outputProfile: 'SHOOTING_GUIDE_SCRIPT_V1',
      },
      'idempotency-a'
    )

    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/projects/project-a/generations',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Idempotency-Key': 'idempotency-a' },
        body: JSON.stringify({
          sourceType: 'BENCHMARK',
          benchmarkAnalysisId: 'benchmark-a',
          outputProfile: 'SHOOTING_GUIDE_SCRIPT_V1',
        }),
      })
    )
  })
})
