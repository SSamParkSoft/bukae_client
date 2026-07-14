'use client'

import { useQuery } from '@tanstack/react-query'
import { getCreditAccount } from '@/lib/services/creditAccount'
import { CREDIT_ACCOUNT_QUERY_KEY } from '@/lib/services/creditQuery'
import { createCreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'
import { useAuthStore } from '@/store/useAuthStore'

export function useCreditAccount() {
  const user = useAuthStore((state) => state.user)
  const query = useQuery({
    queryKey: [...CREDIT_ACCOUNT_QUERY_KEY, user?.email ?? 'anonymous'],
    queryFn: getCreditAccount,
    enabled: Boolean(user),
    staleTime: 30_000,
    retry: false,
  })

  return {
    ...query,
    viewModel: query.data ? createCreditAccountViewModel(query.data) : null,
  }
}
