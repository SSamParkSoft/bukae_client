import { NextResponse } from 'next/server'
import { createSentryEvent, normalizeMetadata } from '@/lib/ops/events'
import { getSentryCorrelationFields } from '@/lib/ops/sentryMetadata'

export const dynamic = 'force-dynamic'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function pickString(record: Record<string, unknown> | null, keys: string[]): string | null {
  if (!record) return null

  for (const key of keys) {
    const value = getString(record[key])
    if (value) return value
  }

  return null
}

export async function POST(request: Request) {
  const expectedSecret = process.env.SENTRY_WEBHOOK_SECRET
  if (expectedSecret) {
    const url = new URL(request.url)
    const providedSecret =
      request.headers.get('x-sentry-webhook-secret') ??
      request.headers.get('x-ops-webhook-secret') ??
      url.searchParams.get('secret')

    if (providedSecret !== expectedSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  const payload = await request.json().catch(() => null)
  if (!isRecord(payload)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const data = isRecord(payload.data) ? payload.data : {}
  const event = isRecord(data.event) ? data.event : null
  const error = isRecord(data.error) ? data.error : null
  const issue = isRecord(data.issue) ? data.issue : null
  const metadata = normalizeMetadata(payload)
  const correlation = getSentryCorrelationFields(metadata)

  await createSentryEvent({
    issueId: pickString(event, ['issue_id']) ?? pickString(issue, ['id']) ?? pickString(error, ['issue_id']),
    eventId: pickString(event, ['event_id', 'id']),
    level: pickString(event, ['level']) ?? pickString(error, ['level']),
    title: pickString(event, ['title', 'message']) ?? pickString(error, ['title', 'message']),
    culprit: pickString(event, ['culprit']) ?? pickString(error, ['culprit']),
    environment: pickString(event, ['environment']),
    release: pickString(event, ['release']),
    webUrl: pickString(error, ['web_url']) ?? pickString(issue, ['web_url']),
    projectId: correlation.projectId,
    userEmail: correlation.userEmail,
    traceId: correlation.traceId,
    actionId: correlation.actionId,
    feature: correlation.feature,
    checkPoint: correlation.checkPoint,
    path: correlation.path,
    metadata,
  })

  return NextResponse.json({ ok: true })
}
