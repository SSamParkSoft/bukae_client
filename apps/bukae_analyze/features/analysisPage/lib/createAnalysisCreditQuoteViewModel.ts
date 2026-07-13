import type { CreditQuote } from '@/lib/types/domain'

interface AnalysisCreditQuoteViewModelInput {
  balance: number
  quote: CreditQuote
}

export interface AnalysisCreditQuoteViewModel {
  canStart: boolean
  requiredCreditsLabel: string
  shortfallCredits: number
}

export function createAnalysisCreditQuoteViewModel({
  balance,
  quote,
}: AnalysisCreditQuoteViewModelInput): AnalysisCreditQuoteViewModel {
  return {
    canStart: balance >= quote.requiredCredits,
    requiredCreditsLabel: quote.requiredCredits.toLocaleString(),
    shortfallCredits: Math.max(0, quote.requiredCredits - balance),
  }
}
