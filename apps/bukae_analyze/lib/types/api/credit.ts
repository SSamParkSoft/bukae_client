import { z } from 'zod'

export const CreditSummarySchema = z.object({
  balance: z.number(),
  planName: z.string(),
  planTotal: z.number(),
})

export type CreditSummaryDto = z.infer<typeof CreditSummarySchema>
