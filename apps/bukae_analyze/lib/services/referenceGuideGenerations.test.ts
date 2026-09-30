import { describe, expect, it, vi } from 'vitest'
import {
  getReferenceGuideGenerationWithFetcher,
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
