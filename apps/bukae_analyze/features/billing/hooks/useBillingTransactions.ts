'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import { getBillingTransactions } from '@/lib/services/billing'

export function billingTransactionsQueryKey(
  userKey: string | null,
  page: number,
  size: number,
) {
  return ['billing-transactions', userKey, page, size] as const
}

export function useBillingTransactions(page = 0, size = 20) {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.email ?? null

  return useQuery({
    queryKey: billingTransactionsQueryKey(userKey, page, size),
    queryFn: () => getBillingTransactions({ page, size }),
    enabled: userKey !== null,
    staleTime: 30_000,
    retry: false,
  })
}
