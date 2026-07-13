import type { QueryClient } from '@tanstack/react-query'

export const CREDIT_SUMMARY_QUERY_KEY = ['credit-summary'] as const

export function invalidateCreditSummary(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: CREDIT_SUMMARY_QUERY_KEY })
}
