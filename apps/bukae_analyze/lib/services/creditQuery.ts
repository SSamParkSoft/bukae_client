import type { QueryClient } from '@tanstack/react-query'
import type { CreditQuoteRequest } from '@/lib/types/domain'

export const CREDIT_SUMMARY_QUERY_KEY = ['credit-summary'] as const

export function creditQuoteQueryKey(request: CreditQuoteRequest) {
  return ['credit-quote', request.operation, request.durationSec ?? null] as const
}

export function invalidateCreditSummary(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: CREDIT_SUMMARY_QUERY_KEY })
}
