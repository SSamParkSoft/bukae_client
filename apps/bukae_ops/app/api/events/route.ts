import { NextResponse } from 'next/server'
import { createOpsEvent, normalizeMetadata } from '@/lib/ops/events'

export const dynamic = 'force-dynamic'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export async function POST(request: Request) {
  const expectedSecret = process.env.OPS_EVENT_SECRET
  if (!expectedSecret) {
    return NextResponse.json({ error: 'OPS_EVENT_SECRET is not configured' }, { status: 503 })
  }

  const providedSecret = request.headers.get('x-ops-event-secret')
  if (providedSecret !== expectedSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  if (!isRecord(body)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const eventName = getString(body.eventName)
  if (!eventName) {
    return NextResponse.json({ error: 'eventName is required' }, { status: 400 })
  }

  await createOpsEvent({
    eventName,
    projectId: getString(body.projectId),
    source: getString(body.source),
    status: getString(body.status),
    metadata: normalizeMetadata(body.metadata),
  })

  return NextResponse.json({ ok: true })
}
