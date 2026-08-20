import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))

import { ReferenceAnalysisResponseSchema, ReferenceAnalysisStatusResponseSchema, ReferenceArtifactUnlockResponseSchema, ReferenceHistoryResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { mapReferenceAnalysis } from './mappers/referenceIntelligenceMapper'
import { createReferenceAnalysis, createReferenceCategory, getHistoryCommonAnalysis, getReferenceAnalysis, getReferenceCategories, getReferenceHistory, unlockReferenceArtifact } from './referenceIntelligence'
import syntheticPayload from '@/features/referenceIntelligence/fixtures/reference-analysis-response-v2-synthetic.json'

const syntheticStatusPayload = {
  ...syntheticPayload,
  promptUnlocked: false,
  reportUnlocked: false,
}

const category = {
  categoryId: '00000000-0000-4000-8000-000000000001',
  name: '제품 소개',
  createdAt: '2026-08-01T00:00:00',
}

const statusResponse = {
  schemaVersion: 'reference-analysis-response.v2',
  referenceAnalysisId: '00000000-0000-4000-8000-000000000010',
  sourceId: '00000000-0000-4000-8000-000000000011',
  sourceUrl: 'https://example.com/video',
  platform: 'YOUTUBE',
  platformVideoId: 'example',
  durationSec: null,
  title: '제품 소개 레퍼런스',
  memo: null,
  status: 'QUEUED',
  failure: null,
  createdAt: '2026-08-01T00:00:00',
  updatedAt: '2026-08-01T00:00:00',
  result: null,
  promptUnlocked: false,
  reportUnlocked: false,
}

const commonStatusResponse = {
  schemaVersion: 'reference-common.v1',
  commonAnalysisId: '00000000-0000-4000-8000-000000000020',
  sourceIds: ['00000000-0000-4000-8000-000000000021'],
  status: 'QUEUED',
  failure: null,
  createdAt: '2026-08-01T00:00:00',
  updatedAt: '2026-08-01T00:00:00',
  result: null,
  thumbnailMosaic: [],
}

const canonicalResult = {
  schemaVersion: 'reference_analysis.v2' as const,
  videoSummary: { content: 'content', flow: 'flow', threeLineSummary: ['one', 'two', 'three'] as [string, string, string] },
  transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 1, text: 'spoken' }],
  scenes: [],
  frameworkStages: [],
  overallStyle: { summary: 'summary', visualTone: 'visual', editingRhythm: 'rhythm', captionStrategy: 'caption', soundStrategy: 'sound', emotionalArc: 'arc' },
  exportPrompt: 'prompt',
}

describe('reference intelligence category and analysis services', () => {
  beforeEach(() => apiFetch.mockReset())

  it('reads the authenticated category list as a raw array', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify([category])))

    await expect(getReferenceCategories()).resolves.toEqual([category])
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/reference-categories')
  })

  it('preserves an empty category list', async () => {
    apiFetch.mockResolvedValue(new Response('[]'))

    await expect(getReferenceCategories()).resolves.toEqual([])
  })

  it('creates exactly one category name object and parses the 201 response', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(category), { status: 201 }))

    await expect(createReferenceCategory(' 제품 소개 ')).resolves.toEqual(category)
    const [url, options] = apiFetch.mock.calls[0] as [string, RequestInit]
    const headers = options.headers as Record<string, string>
    expect(url).toBe('/api/v1/reference-categories')
    expect(options.method).toBe('POST')
    expect(headers['Content-Type']).toBe('application/json')
    if (headers['Idempotency-Key']) expect(headers['Idempotency-Key']).toBeTruthy()
    expect(JSON.parse(String(options.body))).toEqual({ name: '제품 소개' })
  })

  it('sends selected category UUIDs in the unchanged flat analysis body', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(statusResponse), { status: 202 }))
    const request = {
      sourceUrl: 'https://example.com/video',
      title: '제품 소개 레퍼런스',
      categoryIds: [category.categoryId],
      memo: null,
    }

    await expect(createReferenceAnalysis(request, 'reference-test-key')).resolves.toEqual(statusResponse)
    const [url, options] = apiFetch.mock.calls[0] as [string, RequestInit]
    const headers = options.headers as Record<string, string>
    expect(url).toBe('/api/v1/reference-analyses')
    expect(options.method).toBe('POST')
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers['Idempotency-Key']).toBe('reference-test-key')
    expect(JSON.parse(String(options.body))).toEqual(request)
  })

  it('preserves the GET status shape with entitlement fields', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(statusResponse)))

    await expect(getReferenceAnalysis(statusResponse.referenceAnalysisId)).resolves.toEqual(statusResponse)
  })

  it('keeps entitlement fields required and the shared envelope strict', () => {
    expect(ReferenceAnalysisResponseSchema.parse(statusResponse)).toEqual(statusResponse)
    expect(ReferenceAnalysisResponseSchema.parse({ ...statusResponse, status: 'METADATA_PENDING' as const }).durationSec).toBeNull()
    expect(() => ReferenceAnalysisResponseSchema.parse(Object.fromEntries(Object.entries(statusResponse).filter(([key]) => key !== 'promptUnlocked')))).toThrow()
    expect(() => ReferenceAnalysisResponseSchema.parse({ ...statusResponse, promptUnlocked: null })).toThrow()
    expect(() => ReferenceAnalysisResponseSchema.parse({ ...statusResponse, reportUnlocked: 'true' })).toThrow()
    expect(() => ReferenceAnalysisResponseSchema.parse({ ...statusResponse, unexpected: true })).toThrow()
    expect(ReferenceAnalysisStatusResponseSchema.parse(statusResponse)).toEqual(statusResponse)
  })

  it('requests all reference history statuses when status is omitted', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      items: [],
      page: 0,
      size: 20,
      totalElements: 0,
      totalPages: 0,
      hasPrevious: false,
      hasNext: false,
    })))

    await getReferenceHistory()

    expect(apiFetch).toHaveBeenCalledWith('/api/v1/reference-analyses?page=0&size=20&sort=CREATED_AT_DESC')
  })

  it('reads the Common result through the canonical history route', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(commonStatusResponse)))

    await expect(getHistoryCommonAnalysis(commonStatusResponse.commonAnalysisId)).resolves.toMatchObject(commonStatusResponse)
    expect(apiFetch).toHaveBeenCalledWith(`/api/v1/history/common/${commonStatusResponse.commonAnalysisId}`)
  })

  it('unlocks exactly one artifact and parses the closed entitlement response', async () => {
    const unlockResponse = {
      referenceAnalysisId: statusResponse.referenceAnalysisId,
      artifactType: 'REPORT' as const,
      unlocked: true,
      chargedNow: true,
      chargedCredits: 200,
      remainingBalance: 800,
      promptUnlocked: false,
      reportUnlocked: true,
      idempotentReplay: false,
    }
    apiFetch.mockResolvedValue(new Response(JSON.stringify(unlockResponse), { status: 200 }))

    await expect(unlockReferenceArtifact(statusResponse.referenceAnalysisId, 'REPORT', 'unlock-key')).resolves.toEqual(unlockResponse)

    const [url, options] = apiFetch.mock.calls[0] as [string, RequestInit]
    const headers = options.headers as Record<string, string>
    expect(url).toBe(`/api/v1/reference-analyses/${statusResponse.referenceAnalysisId}/artifacts/unlock`)
    expect(options.method).toBe('POST')
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers['Idempotency-Key']).toBe('unlock-key')
    expect(JSON.parse(String(options.body))).toEqual({ artifactType: 'REPORT' })
  })

  it('rejects nullable, unknown, and legacy fields in the entitlement response', () => {
    const response = {
      referenceAnalysisId: statusResponse.referenceAnalysisId,
      artifactType: 'PROMPT' as const,
      unlocked: true,
      chargedNow: false,
      chargedCredits: 0,
      remainingBalance: 1_000,
      promptUnlocked: true,
      reportUnlocked: false,
      idempotentReplay: true,
    }

    expect(ReferenceArtifactUnlockResponseSchema.parse(response)).toEqual(response)
    expect(() => ReferenceArtifactUnlockResponseSchema.parse({ ...response, remainingBalance: null })).toThrow()
    expect(() => ReferenceArtifactUnlockResponseSchema.parse({ ...response, schemaVersion: 'reference-artifact-unlock-response.v1' })).toThrow()
  })

  it('preserves the frozen P004 and U003 transport errors', async () => {
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({ code: 'P004', message: 'idempotency conflict' }), { status: 409 }))
    await expect(unlockReferenceArtifact(statusResponse.referenceAnalysisId, 'PROMPT', 'reused-key')).rejects.toMatchObject({
      status: 409,
      body: expect.stringContaining('P004'),
    })

    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({ code: 'U003', message: 'insufficient credit' }), { status: 402 }))
    await expect(unlockReferenceArtifact(statusResponse.referenceAnalysisId, 'REPORT', 'credit-key')).rejects.toMatchObject({
      status: 402,
      body: expect.stringContaining('U003'),
    })
  })

  it('accepts only the canonical public envelope and enforces result terminality', () => {
    const completed = {
      ...statusResponse,
      status: 'COMPLETED' as const,
      durationSec: 5,
      result: canonicalResult,
    }
    expect(ReferenceAnalysisStatusResponseSchema.parse(completed).result?.schemaVersion).toBe('reference_analysis.v2')
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, schemaVersion: 'reference-analysis-response.v1' })).toThrow()
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, result: canonicalResult })).toThrow()
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...completed, failure: { code: 'INTERNAL', message: 'failed', retryable: false } })).toThrow()
  })

  it('parses a successful V2 detail response before mapping all style fields', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(syntheticStatusPayload), { status: 200 }))

    const parsed = await getReferenceAnalysis(syntheticStatusPayload.referenceAnalysisId)
    const mapped = mapReferenceAnalysis(parsed)

    expect(apiFetch).toHaveBeenCalledWith(`/api/v1/reference-analyses/${syntheticStatusPayload.referenceAnalysisId}`, { cache: 'no-store' })
    expect(mapped.status).toBe('COMPLETED')
    expect(mapped.result?.frameworkStages[0]?.style.soundEffects[0]).toMatchObject({
      choice: 'sound effect choice',
      effect: 'sound effect effect',
      pattern: 'sound effect pattern',
      sceneIds: ['scene-001'],
    })
  })

  it('enforces detail duration nullability by status and accepts non-retryable duration failure', () => {
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, status: 'METADATA_PENDING', durationSec: null }).durationSec).toBeNull()
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, status: 'ANALYZING', durationSec: null })).toThrow()
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, status: 'ANALYZING', durationSec: 180 }).durationSec).toBe(180)
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, status: 'FAILED', durationSec: null, failure: { code: 'INTERNAL', message: 'failed', retryable: false } }).durationSec).toBeNull()
    expect(ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, status: 'FAILED', durationSec: 84.123, failure: { code: 'INTERNAL', message: 'failed', retryable: false } }).durationSec).toBe(84.123)
    expect(ReferenceAnalysisStatusResponseSchema.parse({
      ...statusResponse,
      status: 'FAILED',
      failure: { code: 'REFERENCE_DURATION_CONTRACT_INVALID', message: 'invalid duration', retryable: false },
    }).failure?.retryable).toBe(false)
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({ ...statusResponse, status: 'COMPLETED', durationSec: 180.001, result: canonicalResult })).toThrow()
  })

  it('projects legacy V1 incompatibility as the canonical terminal V2 failure', () => {
    const unavailable = ReferenceAnalysisStatusResponseSchema.parse({
      ...statusResponse,
      status: 'FAILED',
      durationSec: 84.123,
      failure: { code: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED', message: 'V1 result is unavailable in V2.', retryable: false },
    })

    expect(unavailable).toMatchObject({
      schemaVersion: 'reference-analysis-response.v2',
      status: 'FAILED',
      durationSec: 84.123,
      result: null,
      failure: { code: 'REFERENCE_ANALYSIS_VERSION_UNSUPPORTED', retryable: false },
    })
    expect(() => ReferenceAnalysisStatusResponseSchema.parse({
      ...unavailable,
      failure: { ...unavailable.failure!, retryable: true },
    })).toThrow()
  })

  it('rejects unresolved transcript linkage before a V2 result can complete', () => {
    const invalidResult = {
      ...canonicalResult,
      frameworkStages: [{
        id: 'stage-1',
        name: 'Hook',
        startSec: 0,
        endSec: 1,
        role: 'HOOK',
        contentSummary: 'summary',
        sceneIds: [],
        transcriptSegmentIds: ['missing-segment'],
        style: {
          camera: [],
          composition: [],
          editing: [],
          caption: [],
          bgm: [],
          soundEffects: [],
          emotion: [],
        },
      }],
    }

    expect(() => ReferenceAnalysisStatusResponseSchema.parse({
      ...statusResponse,
      status: 'COMPLETED',
      durationSec: 5,
      result: invalidResult,
    })).toThrow()
  })

  it('keeps history as a strict independent contract', () => {
    const historyItem = {
      referenceAnalysisId: statusResponse.referenceAnalysisId,
      sourceId: statusResponse.sourceId,
      title: null,
      platform: statusResponse.platform,
      platformVideoId: statusResponse.platformVideoId,
      status: 'COMPLETED' as const,
      createdAt: statusResponse.createdAt,
      updatedAt: statusResponse.updatedAt,
      categoryIds: [],
    }

    expect(ReferenceHistoryResponseSchema.parse({
      items: [historyItem],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    }).items[0]).toEqual(historyItem)
    expect(() => ReferenceHistoryResponseSchema.parse({
      items: [{ ...historyItem, sourceUrl: statusResponse.sourceUrl }],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })).toThrow()
  })
})
