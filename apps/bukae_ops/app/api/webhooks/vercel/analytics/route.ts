import { NextResponse } from 'next/server'
import { createVercelAnalyticsEvents } from '@/lib/ops/vercelDrains'
import {
  assertAnalyzeProject,
  parseVercelDrainRequest,
  verifyVercelDrainSignature,
} from '@/lib/vercel/drains'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const { rawBody, records } = await parseVercelDrainRequest(request)

  if (!verifyVercelDrainSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 403 })
  }

  if (!records.length) {
    return NextResponse.json({ error: 'Invalid drain payload' }, { status: 400 })
  }

  if (!assertAnalyzeProject(records)) {
    return NextResponse.json({ error: 'Unexpected Vercel project' }, { status: 403 })
  }

  const inserted = await createVercelAnalyticsEvents(records)

  return NextResponse.json({ ok: true, inserted })
}
