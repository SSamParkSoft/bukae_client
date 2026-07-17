'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { getWithdrawalCheck, withdrawAccount } from '@/lib/services/accountWithdrawal'
import { useAuthStore } from '@/store/useAuthStore'

export function accountWithdrawalQueryKey(userId: string | null) {
  return ['account-withdrawal-check', userId] as const
}

export function useAccountWithdrawal(open: boolean) {
  const user = useAuthStore((state) => state.user)
  const checkQuery = useQuery({
    queryKey: accountWithdrawalQueryKey(user?.id ?? null),
    queryFn: getWithdrawalCheck,
    enabled: open && user?.id !== undefined,
    retry: false,
  })
  const withdrawalMutation = useMutation({ mutationFn: withdrawAccount })

  return {
    ...checkQuery,
    check: checkQuery.data ?? null,
    submit: withdrawalMutation.mutateAsync,
    isSubmitting: withdrawalMutation.isPending,
    submitError: withdrawalMutation.error,
    resetSubmit: withdrawalMutation.reset,
  }
}
