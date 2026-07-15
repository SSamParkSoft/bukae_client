'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { purchaseSubscription } from '@/lib/services/billing'
import { CREDIT_ACCOUNT_QUERY_KEY } from '@/lib/services/creditQuery'
import type { ProductCode } from '@/lib/types/domain/credit'

export function usePurchaseSubscription() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (productCode: ProductCode) => purchaseSubscription(productCode),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CREDIT_ACCOUNT_QUERY_KEY })
    },
  })
}
