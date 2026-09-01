import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CommonReferenceStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { CommonHistoryErrorSchema, CreateCommonHistoryRequestSchema, HistoryItemSchema } from '@/lib/types/api/history'

const fixtureRoot = fileURLToPath(new URL('../../e2e/mock-api/src/fixtures/reference-common-public-v3/', import.meta.url))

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

describe('reference Common public V3 bundle', () => {
  it('accepts only the exact Backend inventory and byte digests', async () => {
    const manifestBytes = await readFile(path.join(fixtureRoot, 'manifest.json'))
    const manifest = JSON.parse(manifestBytes.toString()) as {
      bundleVersion: string
      responseVersion: string
      resultVersion: string
      inventory: string[]
    }
    const sha256Sums = await readFile(path.join(fixtureRoot, 'SHA256SUMS'))
    const bundleDigest = (await readFile(path.join(fixtureRoot, 'BUNDLE_DIGEST'), 'utf8')).trim()

    expect(manifest.bundleVersion).toBe('reference-common-public-v3')
    expect(manifest.responseVersion).toBe('reference-common-response.v3')
    expect(manifest.resultVersion).toBe('reference-common.v3')
    expect(manifest.inventory).toHaveLength(29)
    expect(new Set(manifest.inventory).size).toBe(manifest.inventory.length)
    expect((await filesUnder(fixtureRoot)).sort()).toEqual([...manifest.inventory].sort())
    expect(sha256Sums.subarray(-1).toString()).toBe('\n')
    expect(sha256(sha256Sums)).toBe(bundleDigest)

    const entries = sha256Sums.toString('utf8').trimEnd().split('\n').map((line) => {
      const [digest, filename] = line.split(/\s{2}/)
      return { digest, filename }
    })
    const expectedInventory = manifest.inventory.filter((filename) => filename !== 'SHA256SUMS' && filename !== 'BUNDLE_DIGEST')

    expect(entries.map(({ filename }) => filename)).toEqual(expectedInventory)
    expect(new Set(entries.map(({ filename }) => filename)).size).toBe(entries.length)
    for (const { digest, filename } of entries) {
      expect(sha256(await readFile(path.join(fixtureRoot, filename)))).toBe(digest)
    }
  })

  it('strictly parses every positive public V3 contract fixture and rejects the negatives', async () => {
    const json = async (filename: string): Promise<unknown> => JSON.parse(await readFile(path.join(fixtureRoot, filename), 'utf8'))

    await expect(json('create-request-valid.json').then((value) => CreateCommonHistoryRequestSchema.parse(value))).resolves.toBeTruthy()
    await expect(json('create-request-invalid-project.json').then((value) => CreateCommonHistoryRequestSchema.parse(value))).rejects.toThrow()

    for (const filename of ['create-queued.json', 'get-response-analyzing.json', 'get-response-persisting.json', 'get-response-completed.json', 'history-failed.json', 'get-response-expired.json']) {
      await expect(json(filename).then((value) => CommonReferenceStatusResponseSchema.parse(value))).resolves.toBeTruthy()
    }
    const completed = await json('get-response-completed.json') as Record<string, unknown>
    const analyzing = await json('get-response-analyzing.json') as Record<string, unknown>
    const selectedCompleted = await json('get-response-completed-selected-references.json') as { selectedReferences: unknown }
    const selectedNullVideoId = await json('get-response-completed-selected-references-null-video-id.json') as { selectedReferences: unknown }
    const selectedAnalyzing = await json('get-response-analyzing-selected-references.json') as { selectedReferences: unknown }
    const malformedSelected = await json('negative-opt-in-response-malformed-selected-references.json') as { selectedReferences: unknown }

    await expect(Promise.resolve({ ...completed, selectedReferences: selectedCompleted.selectedReferences }).then((value) => CommonReferenceStatusResponseSchema.parse(value))).resolves.toBeTruthy()
    await expect(Promise.resolve({ ...completed, selectedReferences: selectedNullVideoId.selectedReferences }).then((value) => CommonReferenceStatusResponseSchema.parse(value))).resolves.toBeTruthy()
    await expect(Promise.resolve({ ...analyzing, selectedReferences: selectedAnalyzing.selectedReferences }).then((value) => CommonReferenceStatusResponseSchema.parse(value))).resolves.toBeTruthy()
    await expect(Promise.resolve({ ...completed, selectedReferences: malformedSelected.selectedReferences }).then((value) => CommonReferenceStatusResponseSchema.parse(value))).rejects.toThrow()
    await expect(Promise.resolve(completed).then((value) => CommonReferenceStatusResponseSchema.parse(value))).resolves.toBeTruthy()
    for (const filename of ['history-common-item-completed.json', 'history-common-item-completed-selected-references.json', 'history-common-item-completed-selected-references-null.json', 'history-common-item-failed.json']) {
      await expect(json(filename).then((value) => HistoryItemSchema.parse(value))).resolves.toBeTruthy()
    }
    for (const filename of ['error-common-selection-cardinality.json', 'error-common-item-not-found.json']) {
      await expect(json(filename).then((value) => CommonHistoryErrorSchema.parse(value))).resolves.toBeTruthy()
    }
    for (const filename of ['negative-response-unknown-key.json', 'negative-response-ungrounded-external-evidence.json']) {
      await expect(json(filename).then((value) => CommonReferenceStatusResponseSchema.parse(value))).rejects.toThrow()
    }
  })
})
