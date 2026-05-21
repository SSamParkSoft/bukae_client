import crypto from 'crypto'

export type VercelDrainKind = 'analytics' | 'speed-insights'

export type JsonRecord = Record<string, unknown>

export interface ParsedVercelDrainBody {
  rawBody: string
  records: JsonRecord[]
}

export function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function getString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed ? trimmed : null
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }

  return null
}

export function getNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string') return null

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function getRecord(value: unknown): JsonRecord | null {
  return isRecord(value) ? value : null
}

export function getNestedRecord(record: JsonRecord, keys: string[]): JsonRecord | null {
  for (const key of keys) {
    const value = record[key]
    if (isRecord(value)) return value
  }

  return null
}

export function pickString(record: JsonRecord, keys: string[]): string | null {
  for (const key of keys) {
    const value = getString(record[key])
    if (value) return value
  }

  return null
}

export function pickNumber(record: JsonRecord, keys: string[]): number | null {
  for (const key of keys) {
    const value = getNumber(record[key])
    if (value !== null) return value
  }

  return null
}

export function pickTimestamp(record: JsonRecord, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key]

    if (typeof value === 'string') {
      const date = new Date(value)
      if (!Number.isNaN(date.getTime())) return date.toISOString()
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      const milliseconds = value > 10_000_000_000 ? value : value * 1000
      const date = new Date(milliseconds)
      if (!Number.isNaN(date.getTime())) return date.toISOString()
    }
  }

  return null
}

export async function parseVercelDrainRequest(request: Request): Promise<ParsedVercelDrainBody> {
  const rawBody = await request.text()
  const trimmed = rawBody.trim()

  if (!trimmed) {
    return { rawBody, records: [] }
  }

  try {
    const parsed = JSON.parse(trimmed)
    if (Array.isArray(parsed)) {
      return { rawBody, records: parsed.filter(isRecord) }
    }

    return { rawBody, records: isRecord(parsed) ? [parsed] : [] }
  } catch {
    const records = trimmed
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line)
        } catch {
          return null
        }
      })
      .filter(isRecord)

    return { rawBody, records }
  }
}

export function verifyVercelDrainSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.VERCEL_DRAIN_SIGNATURE_SECRET
  if (!secret || !signature) return false

  const expected = crypto.createHmac('sha1', secret).update(rawBody).digest('hex')
  const expectedBuffer = Buffer.from(expected)
  const signatureBuffer = Buffer.from(signature)

  if (expectedBuffer.length !== signatureBuffer.length) return false

  return crypto.timingSafeEqual(expectedBuffer, signatureBuffer)
}

export function isAnalyzeProjectRecord(record: JsonRecord): boolean {
  const expectedProjectId = process.env.BUKAE_ANALYZE_VERCEL_PROJECT_ID
  if (!expectedProjectId) return false

  return pickString(record, ['projectId', 'vercelProjectId']) === expectedProjectId
}

export function filterAnalyzeProjectRecords(records: JsonRecord[]): JsonRecord[] {
  return records.filter(isAnalyzeProjectRecord)
}
