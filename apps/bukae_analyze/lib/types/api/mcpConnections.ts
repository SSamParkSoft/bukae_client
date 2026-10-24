import { z } from 'zod'

export const McpConnectionsSchema = z.object({
  connections: z.array(z.object({
    id: z.string().min(1),
    clientName: z.string().min(1),
    scopes: z.array(z.string()),
    connectedAt: z.string().datetime({ offset: true }),
  })),
})
