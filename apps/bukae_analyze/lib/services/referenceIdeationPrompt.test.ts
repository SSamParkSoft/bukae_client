import { beforeEach, describe, expect, it, vi } from 'vitest'
import basicCompleted from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import completed from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import { ReferenceIdeationResponseSchema } from '@/lib/types/api/referenceIdeation'
import { ServiceResponseError } from './apiError'

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('./apiClient', () => ({ apiFetch: mocks.apiFetch }))

import { getReferenceIdeationPromptSources } from './referenceIdeationPrompt'

const ideation = ReferenceIdeationResponseSchema.parse(completed)

function sourceResponse(index: 0 | 1) {
  const source = ideation.sources[index]
  const response = structuredClone(basicCompleted)
  response.referenceAnalysisId = source.referenceAnalysisId
  response.sourceId = source.sourceId
  response.promptAvailable = false
  response.reportAvailable = false
  response.result.frameworkStages.forEach((stage) => {
    stage.videoEvidence.forEach((evidence) => {
      evidence.referenceAnalysisId = source.referenceAnalysisId
    })
  })
  return response
}

describe('reference ideation prompt source loading', () => {
  beforeEach(() => vi.resetAllMocks())

  it('loads both exact source analyses and retains A/B order when B finishes first', async () => {
    const first = sourceResponse(0)
    const second = sourceResponse(1)
    let resolveFirst!: (response: Response) => void
    const firstResponse = new Promise<Response>((resolve) => { resolveFirst = resolve })
    mocks.apiFetch
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValueOnce(Response.json(second))

    const result = getReferenceIdeationPromptSources(ideation)

    expect(mocks.apiFetch).toHaveBeenCalledTimes(2)
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(1, `/api/v1/reference-analyses/${first.referenceAnalysisId}?errorContract=v2`, { cache: 'no-store' })
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(2, `/api/v1/reference-analyses/${second.referenceAnalysisId}?errorContract=v2`, { cache: 'no-store' })
    await Promise.resolve()
    resolveFirst(Response.json(first))

    await expect(result).resolves.toEqual([first, second])
  })

  it.each(['QUEUED', 'ANALYZING', 'PERSISTING', 'FAILED', 'EXPIRED'] as const)(
    'rejects %s ideations before source I/O', async (status) => {
      await expect(getReferenceIdeationPromptSources({ ...ideation, status, result: null })).rejects.toThrow()
      expect(mocks.apiFetch).not.toHaveBeenCalled()
    }
  )

  it('rejects a completed ideation without a result before source I/O', async () => {
    await expect(getReferenceIdeationPromptSources({ ...ideation, result: null })).rejects.toThrow()
    expect(mocks.apiFetch).not.toHaveBeenCalled()
  })

  it.each([0, 1] as const)('rejects valid non-completed responses from source %i', async (index) => {
    for (const status of ['QUEUED', 'METADATA_PENDING', 'ANALYZING', 'PERSISTING', 'FAILED', 'EXPIRED']) {
      const incomplete = {
        status,
        result: null,
        durationSec: status === 'QUEUED' || status === 'METADATA_PENDING' ? null : 1,
        failure: status === 'FAILED' || status === 'EXPIRED'
          ? { code: 'INTERNAL', message: '원본 분석 미완료', retryable: false }
          : null,
      }
      mocks.apiFetch
        .mockResolvedValueOnce(Response.json({ ...sourceResponse(0), ...(index === 0 ? incomplete : {}) }))
        .mockResolvedValueOnce(Response.json({ ...sourceResponse(1), ...(index === 1 ? incomplete : {}) }))

      await expect(getReferenceIdeationPromptSources(ideation)).rejects.toThrow()
    }
  })

  it.each([0, 1] as const)('rejects missing or invalid result from source %i', async (index) => {
    for (const result of [null, {}, { ...basicCompleted.result, schemaVersion: 'reference_analysis.v2' }]) {
      mocks.apiFetch
        .mockResolvedValueOnce(Response.json({ ...sourceResponse(0), ...(index === 0 ? { result } : {}) }))
        .mockResolvedValueOnce(Response.json({ ...sourceResponse(1), ...(index === 1 ? { result } : {}) }))

      await expect(getReferenceIdeationPromptSources(ideation)).rejects.toThrow()
    }
  })

  it.each([0, 1] as const)('rejects analysis or source ID mismatch from source %i', async (index) => {
    for (const field of ['referenceAnalysisId', 'sourceId'] as const) {
      const mismatch = { [field]: '99999999-9999-4999-8999-999999999999' }
      mocks.apiFetch
        .mockResolvedValueOnce(Response.json({ ...sourceResponse(0), ...(index === 0 ? mismatch : {}) }))
        .mockResolvedValueOnce(Response.json({ ...sourceResponse(1), ...(index === 1 ? mismatch : {}) }))

      await expect(getReferenceIdeationPromptSources(ideation)).rejects.toThrow()
    }
  })

  it.each([0, 1] as const)('preserves an unavailable source %i service error', async (index) => {
    const unavailable = Response.json({ code: 'REFERENCE_ANALYSIS_NOT_FOUND', message: '원본 분석 없음' }, { status: 404 })
    mocks.apiFetch
      .mockResolvedValueOnce(index === 0 ? unavailable : Response.json(sourceResponse(0)))
      .mockResolvedValueOnce(index === 1 ? unavailable : Response.json(sourceResponse(1)))

    const error = await getReferenceIdeationPromptSources(ideation).catch((cause: unknown) => cause)
    expect(error).toBeInstanceOf(ServiceResponseError)
    expect(error).toMatchObject({ status: 404, body: expect.stringContaining('REFERENCE_ANALYSIS_NOT_FOUND') })
  })
})
