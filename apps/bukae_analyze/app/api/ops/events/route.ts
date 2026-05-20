import { NextResponse } from 'next/server'
import { captureAppError } from '@/lib/monitoring/sentry'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'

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
  const traceId = createOperationalTraceId('ops-event-collector')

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
  }).catch((error) => {
    captureAppError(error, {
      flow: 'api_proxy',
      operation: 'emit_ops_event',
      errorKind: 'network_error',
      level: 'warning',
      tags: {
        endpoint_group: 'ops_event_collector',
        feature: 'ops_event_collector',
        check_point: 'emit_ops_event',
        trace_id: traceId,
      },
      context: {
        endpoint_group: 'ops_event_collector',
        feature: 'ops_event_collector',
        check_point: 'emit_ops_event',
        trace_id: traceId,
        event_name: eventName,
        source: getString(body.source),
      },
    })
    return null
  })

  if (!response?.ok) {
    if (response) {
      captureAppError(new Error('Ops event collector returned non-2xx'), {
        flow: 'api_proxy',
        operation: 'emit_ops_event',
        errorKind: 'api_error',
        level: 'warning',
        tags: {
          endpoint_group: 'ops_event_collector',
          feature: 'ops_event_collector',
          check_point: 'emit_ops_event',
          trace_id: traceId,
          status: response.status,
        },
        context: {
          endpoint_group: 'ops_event_collector',
          feature: 'ops_event_collector',
          check_point: 'emit_ops_event',
          trace_id: traceId,
          status: response.status,
          event_name: eventName,
          source: getString(body.source),
        },
      })
    }
    return NextResponse.json({ ok: false }, { status: 202 })
  }

  return NextResponse.json({ ok: true })
}
