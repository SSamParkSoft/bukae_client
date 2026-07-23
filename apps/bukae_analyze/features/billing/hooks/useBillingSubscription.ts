'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import { getBillingSubscription } from '@/lib/services/billing'

export function billingSubscriptionQueryKey(userKey: string | null) {
  return ['billing-subscription', userKey] as const
}

export function useBillingSubscription() {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.id ?? null

  return useQuery({
    queryKey: billingSubscriptionQueryKey(userKey),
    queryFn: getBillingSubscription,
    enabled: userKey !== null,
    staleTime: 30_000,
    retry: false,
  })
}
