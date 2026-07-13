import { z } from 'zod'

export const CreditSummarySchema = z.object({
  balance: z.number(),
  planName: z.string(),
})

export type CreditSummaryDto = z.infer<typeof CreditSummarySchema>
