'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import { getBillingTransaction } from '@/lib/services/billing'

export function billingTransactionQueryKey(userKey: string | null, transactionId: string | null) {
  return ['billing-transaction', userKey, transactionId] as const
}

export function useBillingTransaction(transactionId: string | null) {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.email ?? null

  return useQuery({
    queryKey: billingTransactionQueryKey(userKey, transactionId),
    queryFn: () => getBillingTransaction(transactionId!),
    enabled: userKey !== null && transactionId !== null,
    staleTime: 30_000,
    retry: false,
  })
}
