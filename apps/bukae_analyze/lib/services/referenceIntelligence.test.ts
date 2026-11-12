import { beforeEach, describe, expect, it, vi } from 'vitest'
import basicCompleted from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import basicFailed from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-failed.json'
import commonQueued from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/create-queued.json'
import commonFailed from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-failed.json'
import commonCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import selectedReferencesCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import selectedReferencesAnalyzing from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-analyzing-selected-references.json'
import malformedSelectedReferences from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/negative-opt-in-response-malformed-selected-references.json'
import { CommonReferenceStatusResponseSchema, ReferenceAnalysisStatusResponseSchema, ReferenceHistoryResponseSchema } from '@/lib/types/api/referenceIntelligence'

const mocks = vi.hoisted(() => ({ apiFetch: vi.fn(), throwServiceResponseError: vi.fn() }))
vi.mock('./apiClient', () => ({ apiFetch: mocks.apiFetch }))
vi.mock('./apiError', () => ({ throwServiceResponseError: mocks.throwServiceResponseError }))

import { createReferenceAnalysis, deleteReferenceCategory, getHistoryCommonAnalysis, getReferenceAnalysis, getReferenceHistory, updateReferenceCategory, useReferenceArtifact } from './referenceIntelligence'

function responseJson(body: unknown) {
  return { json: vi.fn().mockResolvedValue(body) } as unknown as Response
}

const referenceHistoryResponse = {
  items: [{
    referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
    sourceId: '00000000-0000-4000-8000-000000000011',
    title: null,
    platform: 'YOUTUBE',
    platformVideoId: 'history-video',
    status: 'COMPLETED',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    categoryIds: [],
    promptAvailable: true,
    reportAvailable: false,
  }],
  page: 0,
  size: 20,
  totalElements: 33,
  totalPages: 2,
  hasNext: true,
  hasPrevious: false,
}

describe('reference intelligence transport', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each(['KOREAN_NARRATIVE_REQUIRED', 'MODEL_OUTPUT_INVALID', 'PROVIDER_TEMPORARY_ERROR', 'PROVIDER_RATE_LIMITED'])('accepts v2 %s while retaining optional legacy category context', async (code) => {
    const failure = { code, message: 'safe message', retryable: true }
    const response = { ...basicFailed, categoryIds: ['55555555-5555-4555-8555-555555555555'], failure }
    expect(ReferenceAnalysisStatusResponseSchema.parse(response)).toEqual(response)
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...basicFailed, failure }).categoryIds).toBeUndefined()
    mocks.apiFetch.mockResolvedValueOnce(responseJson(response))
    await expect(getReferenceAnalysis(basicFailed.referenceAnalysisId)).resolves.toEqual(response)
    expect(mocks.apiFetch).toHaveBeenCalledWith(`/api/v1/reference-analyses/${basicFailed.referenceAnalysisId}?errorContract=v2`, { cache: 'no-store' })
  })

  it('opts into v2 create without requiring category context in the accepted response', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(basicCompleted))
    const request = { sourceUrl: basicCompleted.sourceUrl, title: null, memo: null, categoryIds: [] }
    await expect(createReferenceAnalysis(request, 'intent-key')).resolves.toEqual(basicCompleted)
    expect(mocks.apiFetch).toHaveBeenCalledWith('/api/v1/reference-analyses?errorContract=v2', expect.objectContaining({ method: 'POST', body: JSON.stringify(request), headers: expect.objectContaining({ 'Idempotency-Key': 'intent-key' }) }))
  })

  it('strictly parses canonical public v3 basic responses', () => {
    expect(ReferenceAnalysisStatusResponseSchema.parse(basicCompleted)).toEqual(basicCompleted)
    expect(ReferenceAnalysisStatusResponseSchema.parse(basicFailed)).toEqual(basicFailed)
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...basicCompleted, contractVersion: 'v3' })).toThrow()
  })

  it.each(['INSTAGRAM', 'YOUTUBE', 'TIKTOK'])('accepts collected source metadata in %s status responses', async (platform) => {
    const sourceMetadata = {
      schemaVersion: 'reference-source-metadata.v1', collectedAt: '2026-10-28T06:43:20Z',
      viewCount: 290807, likeCount: 0, commentCount: 64,
      caption: '원본 캡션', description: '영상 설명', title: '원본 제목', publishedAt: '2026-10-09T04:00:06Z',
      author: { id: 'author-1', username: 'creator', displayName: '제작자' }, hashtags: ['영상'],
      comments: { selection: 'LATEST', limit: 10, returnedCount: 1, items: [{ text: '댓글', likeCount: 0, textTruncated: true }] },
      truncatedFields: ['comments'],
    }
    const response = { ...basicCompleted, platform, sourceMetadata }
    mocks.apiFetch.mockResolvedValueOnce(responseJson(response))
    await expect(getReferenceAnalysis(response.referenceAnalysisId)).resolves.toEqual(response)
    expect(ReferenceAnalysisStatusResponseSchema.parse(response).sourceMetadata).not.toHaveProperty('shareCount')
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...response, unrelated: true })).toThrow()
  })

  it('accepts snapshots absent or null before collection and counts above JS safe integer range', () => {
    const pending = { ...basicCompleted, status: 'METADATA_PENDING', durationSec: null, result: null }
    expect(ReferenceAnalysisStatusResponseSchema.parse(pending)).toEqual(pending)
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...pending, sourceMetadata: null })).toMatchObject({ sourceMetadata: null })
    const sourceMetadata = { schemaVersion: 'reference-source-metadata.v1', collectedAt: '2026-10-28T06:43:20Z', viewCount: Number.MAX_SAFE_INTEGER + 1 }
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...basicCompleted, sourceMetadata }).sourceMetadata).toEqual(sourceMetadata)
  })

  it('accepts the version-unsupported detail failure and rejects unknown failure codes', () => {
    const versionUnsupported = {
      ...basicFailed,
      failure: { ...basicFailed.failure, code: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED' },
    }
    expect(ReferenceAnalysisStatusResponseSchema.parse(versionUnsupported)).toEqual(versionUnsupported)
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({
      ...basicFailed,
      failure: { ...basicFailed.failure, code: 'UNKNOWN_FAILURE_CODE' },
    })).toThrow()
  })

  it('strictly parses canonical public v3 common responses', () => {
    expect(CommonReferenceStatusResponseSchema.parse(commonQueued)).toEqual(commonQueued)
    expect(CommonReferenceStatusResponseSchema.parse(commonFailed)).toEqual(commonFailed)
    expect(() => CommonReferenceStatusResponseSchema.parse({ ...commonQueued, commonAnalysisEligible: true })).toThrow()
  })

  it('accepts absent selectedReferences as legacy V3 fallback and fail-stops present invalid opt-in metadata', () => {
    const selected = selectedReferencesCompleted.selectedReferences
    expect(CommonReferenceStatusResponseSchema.parse(commonCompleted)).toEqual(commonCompleted)
    expect(CommonReferenceStatusResponseSchema.parse({ ...commonCompleted, selectedReferences: selected })).toMatchObject({ selectedReferences: selected })
    expect(CommonReferenceStatusResponseSchema.parse({ ...commonQueued, selectedReferences: selectedReferencesAnalyzing.selectedReferences })).toMatchObject({ selectedReferences: null })
    expect(() => CommonReferenceStatusResponseSchema.parse({ ...commonCompleted, selectedReferences: malformedSelectedReferences.selectedReferences })).toThrow()
    expect(() => CommonReferenceStatusResponseSchema.parse({ ...commonCompleted, selectedReferences: [...selected].reverse() })).toThrow()
    expect(() => CommonReferenceStatusResponseSchema.parse({ ...commonCompleted, selectedReferences: selected.map((reference, index) => index === 0 ? { ...reference, platformVideoId: '   ' } : reference) })).toThrow()
  })

  it('uses strict detail transports for current Basic and Common records', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(basicCompleted)).mockResolvedValueOnce(responseJson(commonQueued))
    await expect(getReferenceAnalysis(basicCompleted.referenceAnalysisId)).resolves.toEqual(basicCompleted)
    await expect(getHistoryCommonAnalysis(commonQueued.commonAnalysisId)).resolves.toEqual(commonQueued)
  })

  it('omits the opt-in query by default and sends it only when explicitly requested', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(commonQueued)).mockResolvedValueOnce(responseJson({
      ...commonCompleted,
      selectedReferences: selectedReferencesCompleted.selectedReferences,
    }))

    await expect(getHistoryCommonAnalysis(commonQueued.commonAnalysisId)).resolves.toEqual(commonQueued)
    await expect(getHistoryCommonAnalysis(commonCompleted.commonAnalysisId, { includeSelectedReferences: true })).resolves.toMatchObject({ selectedReferences: selectedReferencesCompleted.selectedReferences })

    expect(mocks.apiFetch).toHaveBeenNthCalledWith(1, `/api/v1/history/common/${commonQueued.commonAnalysisId}`)
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(2, `/api/v1/history/common/${commonCompleted.commonAnalysisId}?includeSelectedReferences=true`)
  })

  it('parses the current paginated Reference history response and rejects unrelated item keys', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(referenceHistoryResponse))

    await expect(getReferenceHistory()).resolves.toEqual(referenceHistoryResponse)
    expect(mocks.apiFetch).toHaveBeenCalledWith('/api/v1/reference-analyses?errorContract=v2&page=0&size=20&sort=CREATED_AT_DESC')
    expect(() => ReferenceHistoryResponseSchema.parse({
      ...referenceHistoryResponse,
      items: [{ ...referenceHistoryResponse.items[0], unexpected: true }],
    })).toThrow()
  })

  it('records a V3 prompt action through the plan contract', async () => {
    const action = {
      referenceAnalysisId: basicCompleted.referenceAnalysisId,
      artifactType: 'PROMPT',
      allowed: true,
    }
    mocks.apiFetch.mockResolvedValueOnce(responseJson(action))

    await expect(useReferenceArtifact(basicCompleted.referenceAnalysisId, 'PROMPT', 'prompt-use-1')).resolves.toEqual(action)
    expect(mocks.apiFetch).toHaveBeenCalledWith(
      `/api/v1/reference-analyses/${basicCompleted.referenceAnalysisId}/artifacts/use`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ artifactType: 'PROMPT' }) })
    )
  })

  it('renames and deletes categories through category-specific endpoints', async () => {
    const categoryId = '88888888-8888-4888-8888-888888888888'
    const category = { categoryId, name: '수정 이름', createdAt: '2026-09-22T00:00:00Z' }
    mocks.apiFetch.mockResolvedValueOnce(responseJson(category)).mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(updateReferenceCategory(categoryId, '  수정 이름  ')).resolves.toEqual(category)
    await expect(deleteReferenceCategory(categoryId)).resolves.toBeUndefined()

    expect(mocks.apiFetch).toHaveBeenNthCalledWith(1, `/api/v1/reference-categories/${categoryId}`, expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ name: '수정 이름' }) }))
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(2, `/api/v1/reference-categories/${categoryId}`, { method: 'DELETE' })
  })
})
