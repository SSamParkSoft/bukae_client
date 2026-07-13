export interface CreditSummary {
  balance: number
  planName: string
}

export type CreditOperation = 'ANALYSIS' | 'GENERATION'
export type CreditTier = 'ONE_MINUTE' | 'TWO_MINUTE' | 'THREE_MINUTE'

export interface CreditQuoteRequest {
  operation: CreditOperation
  durationSec?: number
}

export interface CreditQuote {
  operation: CreditOperation
  durationSec: number | null
  tier: CreditTier
  requiredCredits: number
}
