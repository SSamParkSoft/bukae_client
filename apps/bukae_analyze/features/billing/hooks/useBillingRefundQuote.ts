'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import { getBillingRefundQuote } from '@/lib/services/billing'
import type { BillingSubscription } from '@/lib/types/domain/billing'

const REFUND_QUOTE_STATUSES: BillingSubscription['status'][] = ['ACTIVE', 'CANCEL_SCHEDULED']

export function billingRefundQuoteQueryKey(userKey: string | null, subscriptionId: string | null) {
  return ['billing-refund-quote', userKey, subscriptionId] as const
}

export function useBillingRefundQuote(subscription: BillingSubscription | null | undefined) {
  const user = useAuthStore((state) => state.user)
  const userKey = user?.id ?? null
  const enabled = Boolean(
    userKey
    && subscription
    && subscription.productCode === 'PRO_SIX_MONTH'
    && REFUND_QUOTE_STATUSES.includes(subscription.status),
  )

  return useQuery({
    queryKey: billingRefundQuoteQueryKey(userKey, subscription?.subscriptionId ?? null),
    queryFn: () => getBillingRefundQuote(subscription!.subscriptionId),
    enabled,
    staleTime: 30_000,
    retry: false,
  })
}
