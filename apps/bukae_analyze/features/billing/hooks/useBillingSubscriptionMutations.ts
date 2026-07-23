'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import {
  cancelBillingSubscription,
  removeBillingPaymentMethod,
  requestBillingRefund,
  resumeBillingSubscription,
} from '@/lib/services/billing'
import { invalidateCreditCaches } from '@/lib/services/creditQuery'
import { billingSubscriptionQueryKey } from './useBillingSubscription'

export function useBillingSubscriptionMutations() {
  const queryClient = useQueryClient()
  const userKey = useAuthStore((state) => state.user?.id ?? null)

  const invalidateBillingState = async () => {
    await Promise.all([
      invalidateCreditCaches(queryClient),
      queryClient.invalidateQueries({ queryKey: billingSubscriptionQueryKey(userKey) }),
      queryClient.invalidateQueries({ queryKey: ['billing-transactions', userKey] }),
    ])
  }

  return {
    cancel: useMutation({
      mutationFn: cancelBillingSubscription,
      onSuccess: invalidateBillingState,
    }),
    resume: useMutation({
      mutationFn: resumeBillingSubscription,
      onSuccess: invalidateBillingState,
    }),
    refund: useMutation({
      mutationFn: ({ subscriptionId, expectedAmountKrw }: {
        subscriptionId: string
        expectedAmountKrw: number
      }) => requestBillingRefund(subscriptionId, expectedAmountKrw),
      onSuccess: invalidateBillingState,
    }),
    removePaymentMethod: useMutation({
      mutationFn: removeBillingPaymentMethod,
      onSuccess: invalidateBillingState,
    }),
  }
}
