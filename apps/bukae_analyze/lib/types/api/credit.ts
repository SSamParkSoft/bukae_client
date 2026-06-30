import { z } from 'zod'

export const CreditTierSchema = z.object({
  tier: z.enum(['ONE_MINUTE', 'TWO_MINUTE', 'THREE_MINUTE']),
  maxDurationSec: z.number(),
  analysisCost: z.number(),
  generationCost: z.number(),
})

export const CreditSummarySchema = z.object({
  balance: z.number(),
  planName: z.string(),
  planTotal: z.number(),
  tiers: z.array(CreditTierSchema),
})

export type CreditTierDto = z.infer<typeof CreditTierSchema>
export type CreditSummaryDto = z.infer<typeof CreditSummarySchema>
