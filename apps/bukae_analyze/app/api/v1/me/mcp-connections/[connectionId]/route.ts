import type { NextRequest } from 'next/server'
import { mcpConnectionsRequest } from '@/lib/server/mcpConnections'

type Context = { params: Promise<{ connectionId: string }> }

export async function DELETE(request: NextRequest, context: Context) {
  return mcpConnectionsRequest(request, (await context.params).connectionId)
}
