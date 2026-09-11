'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import {
  getBillingTransactionRefundQuote,
  requestBillingTransactionRefund,
} from '@/lib/services/billing'
import { invalidateCreditCaches } from '@/lib/services/creditQuery'
import type { BillingTransactionDetail } from '@/lib/types/domain/billing'
import { billingTransactionQueryKey } from './useBillingTransaction'

export function billingTransactionRefundQuoteQueryKey(
  userKey: string | null,
  paymentTransactionId: string | null,
) {
  return ['billing-transaction-refund-quote', userKey, paymentTransactionId] as const
}

export function useBillingTransactionRefundQuote(
  transaction: BillingTransactionDetail | null | undefined,
) {
  const userKey = useAuthStore((state) => state.user?.id ?? null)
  const isOneTimePurchase = transaction?.productCode === 'TOP_UP_7000'
    || transaction?.productCode === 'SERVICE_PASS_7000'
  const canFetchQuote = transaction?.status === 'PAID' && transaction.refundStatus === 'NONE'

  return useQuery({
    queryKey: billingTransactionRefundQuoteQueryKey(
      userKey,
      transaction?.paymentTransactionId ?? null,
    ),
    queryFn: () => getBillingTransactionRefundQuote(transaction!.paymentTransactionId),
    enabled: userKey !== null && isOneTimePurchase && canFetchQuote,
    staleTime: 30_000,
    retry: false,
  })
}

export function useBillingTransactionRefundMutation() {
  const queryClient = useQueryClient()
  const userKey = useAuthStore((state) => state.user?.id ?? null)

  return useMutation({
    mutationFn: ({ paymentTransactionId, expectedAmountKrw }: {
      paymentTransactionId: string
      expectedAmountKrw: number
    }) => requestBillingTransactionRefund(paymentTransactionId, expectedAmountKrw),
    onSuccess: async (detail, variables) => {
      queryClient.setQueryData(
        billingTransactionQueryKey(userKey, variables.paymentTransactionId),
        detail,
      )
      await Promise.all([
        invalidateCreditCaches(queryClient),
        queryClient.invalidateQueries({ queryKey: billingTransactionQueryKey(userKey, variables.paymentTransactionId) }),
        queryClient.invalidateQueries({ queryKey: ['billing-transactions', userKey] }),
        queryClient.invalidateQueries({ queryKey: billingTransactionRefundQuoteQueryKey(userKey, variables.paymentTransactionId) }),
      ])
    },
  })
}
