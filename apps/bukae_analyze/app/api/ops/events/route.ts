import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export async function POST(request: Request) {
  const collectorUrl = process.env.OPS_COLLECTOR_URL
  const eventSecret = process.env.OPS_EVENT_SECRET

  if (!collectorUrl || !eventSecret) {
    return NextResponse.json({ ok: true, skipped: true })
  }

  const body = await request.json().catch(() => null)
  if (!isRecord(body)) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const eventName = getString(body.eventName)
  if (!eventName) {
    return NextResponse.json({ error: 'eventName is required' }, { status: 400 })
  }

  const response = await fetch(collectorUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ops-event-secret': eventSecret,
    },
    body: JSON.stringify(body),
  }).catch(() => null)

  if (!response?.ok) {
    return NextResponse.json({ ok: false }, { status: 202 })
  }

  return NextResponse.json({ ok: true })
}
