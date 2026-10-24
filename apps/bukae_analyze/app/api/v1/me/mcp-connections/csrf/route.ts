import { issueMcpCsrf } from '@/lib/server/mcpConnections'

export function GET() {
  return issueMcpCsrf()
}
