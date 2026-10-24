import { McpConnectionsSchema } from '@/lib/types/api/mcpConnections'
import type { McpConnection } from '@/lib/types/domain/mcpConnections'

export function mapMcpConnections(value: unknown): McpConnection[] {
  return McpConnectionsSchema.parse(value).connections
}
