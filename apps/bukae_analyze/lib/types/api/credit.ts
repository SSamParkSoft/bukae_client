import { z } from 'zod'

export const CreditSummarySchema = z.object({
  balance: z.number(),
  planName: z.string(),
})

export type CreditSummaryDto = z.infer<typeof CreditSummarySchema>

export const CreditOperationSchema = z.enum(['ANALYSIS', 'GENERATION'])
export const CreditTierSchema = z.enum(['ONE_MINUTE', 'TWO_MINUTE', 'THREE_MINUTE'])

export const CreditQuoteSchema = z.object({
  operation: CreditOperationSchema,
  durationSec: z.number().positive().max(180).nullable(),
  tier: CreditTierSchema,
  requiredCredits: z.number().int().nonnegative(),
})

export type CreditQuoteDto = z.infer<typeof CreditQuoteSchema>
