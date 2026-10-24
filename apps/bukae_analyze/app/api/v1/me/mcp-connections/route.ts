import type { NextRequest } from 'next/server'
import { mcpConnectionsRequest } from '@/lib/server/mcpConnections'

export function GET(request: NextRequest) {
  return mcpConnectionsRequest(request)
}
