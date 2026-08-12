import { describe, expect, it, vi } from 'vitest'
import {
  getReferenceGuideGenerationWithFetcher,
  startReferenceGuideGenerationWithFetcher,
} from './referenceGuideGenerations'

const response = {
  referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
  projectId: '00000000-0000-4000-8000-000000000002',
  generationRequestId: '00000000-0000-4000-8000-000000000003',
  status: 'QUEUED',
  guideArtifact: null,
  scriptArtifact: null,
  failure: null,
  createdAt: '2026-08-01T00:00:00Z',
  updatedAt: '2026-08-01T00:00:00Z',
}

describe('reference guide generations service', () => {
  it('posts the exact output profile and idempotency key', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }))

    const result = await startReferenceGuideGenerationWithFetcher(
      fetcher,
      response.referenceAnalysisId,
      { outputProfile: 'SHOOTING_GUIDE_SCRIPT_V1' },
      'reference-guide-key',
    )

    expect(result.generationRequestId).toBe(response.generationRequestId)
    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/reference-analyses/00000000-0000-4000-8000-000000000001/guide-generations',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'reference-guide-key',
        },
        body: JSON.stringify({ outputProfile: 'SHOOTING_GUIDE_SCRIPT_V1' }),
      }),
    )
  })

  it('reads the operation by reference and generation identity', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 200 }))

    await getReferenceGuideGenerationWithFetcher(
      fetcher,
      response.referenceAnalysisId,
      response.generationRequestId,
    )

    expect(fetcher).toHaveBeenCalledWith(
      '/api/v1/reference-analyses/00000000-0000-4000-8000-000000000001/guide-generations/00000000-0000-4000-8000-000000000003',
    )
  })
})
