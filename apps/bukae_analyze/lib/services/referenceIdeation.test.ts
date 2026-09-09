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
import {
  CreateReferenceIdeationRequestSchema,
  ReferenceIdeationHistoryResponseSchema,
  ReferenceIdeationResponseSchema,
} from '@/lib/types/api/referenceIdeation'

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  throwServiceResponseError: vi.fn(),
}))

vi.mock('./apiClient', () => ({ apiFetch: mocks.apiFetch }))
vi.mock('./apiError', () => ({ throwServiceResponseError: mocks.throwServiceResponseError }))

import {
  createReferenceIdeationWithFetcher,
  getReferenceIdeationHistoryWithFetcher,
  getReferenceIdeationWithFetcher,
} from './referenceIdeation'

const fixtureRoot = fileURLToPath(new URL('../../e2e/mock-api/src/fixtures/reference-ideation-public-v1/', import.meta.url))

function responseJson(body: unknown): Response {
  return { json: vi.fn().mockResolvedValue(body) } as unknown as Response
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
    expect(mocks.apiFetch).toHaveBeenCalledWith('/api/v1/reference-ideations', expect.objectContaining({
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
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(1, `/api/v1/reference-ideations/${completed.referenceIdeationId}`, { cache: 'no-store' })
    expect(mocks.apiFetch).toHaveBeenNthCalledWith(2, '/api/v1/reference-ideations?limit=100&offset=0')
  })
})
