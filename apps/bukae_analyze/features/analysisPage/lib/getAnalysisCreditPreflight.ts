import { getCreditQuote, getCreditSummary } from '@/lib/services/credits'
import type { CreditQuote, CreditSummary } from '@/lib/types/domain'
import { createAnalysisCreditQuoteViewModel } from './createAnalysisCreditQuoteViewModel'

interface AnalysisCreditPreflightDependencies {
  getCreditSummary: () => Promise<CreditSummary>
  getCreditQuote: () => Promise<CreditQuote>
}

const defaultDependencies: AnalysisCreditPreflightDependencies = {
  getCreditSummary,
  getCreditQuote: () => getCreditQuote({ operation: 'ANALYSIS' }),
}

export async function getAnalysisCreditPreflight(
  dependencies: AnalysisCreditPreflightDependencies = defaultDependencies
) {
  const [creditSummary, quote] = await Promise.all([
    dependencies.getCreditSummary(),
    dependencies.getCreditQuote(),
  ])

  return createAnalysisCreditQuoteViewModel({
    balance: creditSummary.balance,
    quote,
  })
}
