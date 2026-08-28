import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const fixtureRoot = fileURLToPath(new URL('../../e2e/mock-api/src/fixtures/reference-common-public-v3/', import.meta.url))

function sha256(value: Buffer | string): string {
  return createHash('sha256').update(value).digest('hex')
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
})
