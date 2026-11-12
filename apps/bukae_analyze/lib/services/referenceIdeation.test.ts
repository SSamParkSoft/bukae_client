import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import createRequest from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/create-request-valid.json'
import queued from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-queued.json'
import completed from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-completed.json'
import failed from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-failed.json'
import history from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/history-response.json'
import invalidVersion from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-invalid-version.json'
import invalidMissing from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-invalid-missing.json'
import invalidExtra from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-invalid-extra.json'
import invalidSourceOrder from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/response-invalid-source-order.json'
import promptRequest from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/artifact-use-prompt-request.json'
import reportRequest from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/artifact-use-report-request.json'
import promptUse from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/artifact-use-prompt-response.json'
import reportUse from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/artifact-use-report-response.json'
import replayUse from '@/e2e/mock-api/src/fixtures/reference-ideation-public-v1/fixtures/artifact-use-replay-response.json'
import {
  CreateReferenceIdeationRequestSchema,
  ReferenceIdeationArtifactUseRequestSchema,
  ReferenceIdeationArtifactUseResponseSchema,
  ReferenceIdeationHistoryResponseSchema,
  ReferenceIdeationResponseSchema,
} from '@/lib/types/api/referenceIdeation'

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
}))

vi.mock('./apiClient', () => ({ apiFetch: mocks.apiFetch }))

import {
  createReferenceIdeationWithFetcher,
  getReferenceIdeationHistoryWithFetcher,
  getReferenceIdeationWithFetcher,
  recordReferenceIdeationArtifactUse,
  recordReferenceIdeationArtifactUseWithFetcher,
} from './referenceIdeation'
import { ServiceResponseError } from './apiError'
import type { ReferenceIdeationArtifactType } from '@/lib/types/domain/referenceIdeation'

const fixtureRoot = fileURLToPath(new URL('../../e2e/mock-api/src/fixtures/reference-ideation-public-v1/', import.meta.url))

function responseJson(body: unknown): Response {
  return Response.json(body)
}

function sha256(value: Buffer | string): string {
  return createHash('sha256').update(value).digest('hex')
}

async function filesUnder(directory: string, prefix = ''): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const relativePath = path.join(prefix, entry.name)
    if (entry.isDirectory()) return filesUnder(path.join(directory, entry.name), relativePath)
    return [relativePath]
  }))
  return nested.flat()
}

describe('reference ideation public V1 bundle', () => {
  beforeEach(() => vi.clearAllMocks())

  it('matches backend inventory and byte digests', async () => {
    const manifestBytes = await readFile(path.join(fixtureRoot, 'manifest.json'))
    const manifest = JSON.parse(manifestBytes.toString()) as { bundleVersion: string; inventory: string[] }
    const sha256Sums = await readFile(path.join(fixtureRoot, 'SHA256SUMS'))
    const bundleDigest = (await readFile(path.join(fixtureRoot, 'BUNDLE_DIGEST'), 'utf8')).trim()

    expect(manifest.bundleVersion).toBe('reference-ideation-public-v1')
    expect((await filesUnder(fixtureRoot)).sort()).toEqual([...manifest.inventory].sort())
    expect(sha256(sha256Sums)).toBe(bundleDigest)
    for (const line of sha256Sums.toString('utf8').trimEnd().split('\n')) {
      const [digest, filename] = line.split(/\s{2}/)
      expect(sha256(await readFile(path.join(fixtureRoot, filename!)))).toBe(digest)
    }
  })

  it('strictly parses positive fixtures and rejects schema/relational negatives', () => {
    expect(CreateReferenceIdeationRequestSchema.parse(createRequest)).toEqual(createRequest)
    expect(ReferenceIdeationResponseSchema.parse(queued)).toEqual(queued)
    expect(ReferenceIdeationResponseSchema.parse(completed)).toEqual(completed)
    expect(ReferenceIdeationResponseSchema.parse(failed)).toEqual(failed)
    expect(ReferenceIdeationHistoryResponseSchema.parse(history)).toEqual(history)

    for (const fixture of [invalidVersion, invalidMissing, invalidExtra, invalidSourceOrder]) {
      expect(() => ReferenceIdeationResponseSchema.parse(fixture)).toThrow()
    }
    expect(() => CreateReferenceIdeationRequestSchema.parse({
      sources: [createRequest.sources[0], createRequest.sources[0]],
    })).toThrow()
  })

  it('posts create request with idempotency key and returns independent domain shape', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(queued))

    await expect(createReferenceIdeationWithFetcher(mocks.apiFetch, createRequest, 'ideation-key'))
      .resolves.toEqual(queued)
    expect(mocks.apiFetch).toHaveBeenCalledWith('/api/v1/reference-ideations?errorContract=v2', expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'ideation-key' },
      body: JSON.stringify(createRequest),
    }))
  })

  it('requires a result exactly when the response is completed', () => {
    expect(() => ReferenceIdeationResponseSchema.parse({ ...completed, result: null })).toThrow()
    for (const status of ['QUEUED', 'ANALYZING', 'PERSISTING', 'FAILED', 'EXPIRED']) {
      expect(() => ReferenceIdeationResponseSchema.parse({ ...completed, status })).toThrow()
    }
  })

  it('gets detail and paginated history through exact endpoints', async () => {
    mocks.apiFetch
      .mockResolvedValueOnce(responseJson(completed))
      .mockResolvedValueOnce(responseJson(history))

    await expect(getReferenceIdeationWithFetcher(mocks.apiFetch, completed.referenceIdeationId)).resolves.toEqual(completed)
    await expect(getReferenceIdeationHistoryWithFetcher(mocks.apiFetch, { limit: 120, offset: -3 })).resolves.toEqual(history)
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(1, `/api/v1/reference-ideations/${completed.referenceIdeationId}?errorContract=v2`, { cache: 'no-store' })
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(2, '/api/v1/reference-ideations?errorContract=v2&limit=100&offset=0')
  })

  it.each(['promptAvailable', 'reportAvailable'] as const)('rejects invalid %s values and preserves true', (field) => {
    for (const value of [null, 'true', 'false', 0, 1]) {
      const detail = { ...completed, [field]: value }
      expect(ReferenceIdeationResponseSchema.safeParse(detail).success).toBe(false)
      expect(ReferenceIdeationHistoryResponseSchema.safeParse({ ...history, items: [detail] }).success).toBe(false)
    }
    expect(ReferenceIdeationResponseSchema.parse({ ...completed, [field]: true })[field]).toBe(true)
  })
})

describe('reference ideation artifact use', () => {
  beforeEach(() => vi.clearAllMocks())

  it('strictly accepts backend request and response fixtures', () => {
    for (const fixture of [promptRequest, reportRequest]) {
      expect(ReferenceIdeationArtifactUseRequestSchema.parse(fixture)).toEqual(fixture)
    }
    for (const fixture of [promptUse, reportUse, replayUse]) {
      expect(ReferenceIdeationArtifactUseResponseSchema.parse(fixture)).toEqual(fixture)
    }
    for (const fixture of [{}, { artifactType: 'PDF' }, { ...promptRequest, extra: true }]) {
      expect(ReferenceIdeationArtifactUseRequestSchema.safeParse(fixture).success).toBe(false)
    }
  })

  it.each([
    ['PROMPT', promptUse],
    ['REPORT', reportUse],
  ] as const)('posts %s with the explicit trimmed key and returns the allowed action', async (artifactType, fixture) => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(fixture))
    await expect(recordReferenceIdeationArtifactUseWithFetcher(
      mocks.apiFetch, promptUse.commonAnalysisId, artifactType, '  action-key  '
    )).resolves.toEqual(fixture)
    expect(mocks.apiFetch).toHaveBeenCalledWith(
      `/api/v1/reference-ideations/${promptUse.commonAnalysisId}/artifacts/use`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'action-key' },
        body: JSON.stringify({ artifactType }),
      }
    )
  })

  it('uses the browser fetcher and preserves a replay response', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(replayUse))
    await expect(recordReferenceIdeationArtifactUse(promptUse.commonAnalysisId, 'PROMPT', 'replay-key'))
      .resolves.toEqual(replayUse)
  })

  it.each([undefined, null, '', '   ', 'x'.repeat(129)])('rejects invalid key %s before I/O', async (key) => {
    await expect(recordReferenceIdeationArtifactUseWithFetcher(
      mocks.apiFetch, promptUse.commonAnalysisId, 'PROMPT', key as string
    )).rejects.toThrow()
    expect(mocks.apiFetch).not.toHaveBeenCalled()
  })

  it('accepts a key with exactly 128 characters after trimming', async () => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(promptUse))
    await recordReferenceIdeationArtifactUseWithFetcher(
      mocks.apiFetch, promptUse.commonAnalysisId, 'PROMPT', ` ${'x'.repeat(128)} `
    )
    expect(mocks.apiFetch.mock.calls[0]?.[1].headers['Idempotency-Key']).toBe('x'.repeat(128))
  })

  it.each(['', 'not-a-uuid', '../artifacts', `${promptUse.commonAnalysisId}/extra`])('rejects invalid ID %s before I/O', async (id) => {
    await expect(recordReferenceIdeationArtifactUseWithFetcher(mocks.apiFetch, id, 'PROMPT', 'key')).rejects.toThrow()
    expect(mocks.apiFetch).not.toHaveBeenCalled()
  })

  it.each(['PDF', 'prompt', '', null, undefined])('rejects invalid artifact %s before I/O', async (artifactType) => {
    await expect(recordReferenceIdeationArtifactUseWithFetcher(
      mocks.apiFetch, promptUse.commonAnalysisId, artifactType as ReferenceIdeationArtifactType, 'key'
    )).rejects.toThrow()
    expect(mocks.apiFetch).not.toHaveBeenCalled()
  })

  it.each([
    { ...promptUse, commonAnalysisId: '44444444-4444-4444-8444-444444444444' },
    reportUse,
    { ...promptUse, allowed: false },
  ])('rejects responses that do not allow the requested ideation and artifact', async (body) => {
    mocks.apiFetch.mockResolvedValueOnce(responseJson(body))
    await expect(recordReferenceIdeationArtifactUseWithFetcher(
      mocks.apiFetch, promptUse.commonAnalysisId, 'PROMPT', 'key'
    )).rejects.toThrow()
  })

  it('requires every action response field and rejects extras or invalid primitive values', () => {
    for (const field of Object.keys(promptUse)) {
      const body: Record<string, unknown> = { ...promptUse }
      delete body[field]
      expect(ReferenceIdeationArtifactUseResponseSchema.safeParse(body).success, field).toBe(false)
    }
    const invalidValues: Record<string, unknown[]> = {
      commonAnalysisId: ['', 'invalid'],
      artifactType: ['PDF', 'prompt'],
      allowed: [false, null, 'true'],
      extra: [true],
    }
    for (const [field, values] of Object.entries(invalidValues)) {
      for (const value of values) {
        expect(ReferenceIdeationArtifactUseResponseSchema.safeParse({ ...promptUse, [field]: value }).success, field).toBe(false)
      }
    }
  })

  it.each([
    [400, 'COMMON_IDEMPOTENCY_KEY_REQUIRED'], [400, 'C001'], [401, 'A001'], [403, 'A003'],
    [404, 'REFERENCE_IDEATION_NOT_FOUND'], [404, 'U001'],
    [409, 'REFERENCE_IDEATION_RESULT_UNAVAILABLE'], [409, 'PLAN004'], [409, 'PLAN003'], [402, 'PLAN001'],
  ])('preserves HTTP %s service error code %s', async (status, code) => {
    const body = { code, message: '서버 오류' }
    mocks.apiFetch.mockResolvedValueOnce(Response.json(body, { status: Number(status) }))
    const error = await recordReferenceIdeationArtifactUseWithFetcher(
      mocks.apiFetch, promptUse.commonAnalysisId, 'PROMPT', 'key'
    ).catch((cause: unknown) => cause)
    expect(error).toBeInstanceOf(ServiceResponseError)
    expect(error).toMatchObject({ status, body: JSON.stringify(body) })
  })
})
