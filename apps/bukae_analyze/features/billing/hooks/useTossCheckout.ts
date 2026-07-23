'use client'

import { useMemo } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useAuthStore } from '@/store/useAuthStore'
import { createBillingCheckoutSession } from '@/lib/services/billing'
import type { BillingCheckoutSession, BillingProductCode } from '@/lib/types/domain/billing'
import { createTossPaymentsGateway, type TossCustomer } from '../lib/tossPaymentsGateway'

export function useTossCheckout() {
  const user = useAuthStore((state) => state.user)
  const gateway = useMemo(() => createTossPaymentsGateway(), [])

  return useMutation({
    mutationFn: async (productCode: BillingProductCode): Promise<BillingCheckoutSession> => {
      if (!user) {
        throw new Error('로그인이 필요합니다')
      }

      const session = await createBillingCheckoutSession(productCode)
      const customer: TossCustomer = { name: user.name, email: user.email }
      await gateway.requestCheckout(session, customer)
      return session
    },
  })
}
