import { NextResponse } from 'next/server'
import { createVercelAnalyticsEvents } from '@/lib/ops/vercelDrains'
import {
  filterAnalyzeProjectRecords,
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

  const analyzeRecords = filterAnalyzeProjectRecords(records)
  const inserted = await createVercelAnalyticsEvents(analyzeRecords)

  return NextResponse.json({ ok: true, inserted, ignored: records.length - analyzeRecords.length })
}
