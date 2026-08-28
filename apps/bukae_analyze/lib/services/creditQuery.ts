import type { QueryClient } from '@tanstack/react-query'

export const CREDIT_SUMMARY_QUERY_KEY = ['credit-summary'] as const
export const CREDIT_ACCOUNT_QUERY_KEY = ['credit-account'] as const

export function invalidateCreditSummary(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: CREDIT_SUMMARY_QUERY_KEY })
}

export function invalidateCreditAccount(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: CREDIT_ACCOUNT_QUERY_KEY })
}

export async function invalidateCreditCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    invalidateCreditSummary(queryClient),
    invalidateCreditAccount(queryClient),
  ])
}

export async function invalidateAccountRecoveryCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    invalidateCreditCaches(queryClient),
    queryClient.invalidateQueries({ queryKey: ['billing-subscription'] }),
  ])
}
