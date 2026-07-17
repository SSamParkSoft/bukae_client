'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  AccountWithdrawalConflictError,
  getWithdrawalCheck,
  withdrawAccount,
} from '@/lib/services/accountWithdrawal'
import { clearServerAccessToken } from '@/lib/services/authSession'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import type { AccountWithdrawalCheck } from '@/lib/types/domain/accountWithdrawal'
import { useAuthStore } from '@/store/useAuthStore'

export function accountWithdrawalQueryKey(userId: string | null) {
  return ['account-withdrawal-check', userId] as const
}

function latestCheckFromError(error: unknown): AccountWithdrawalCheck | null {
  return error instanceof AccountWithdrawalConflictError ? error.check : null
}

export function useAccountWithdrawal(open: boolean) {
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const router = useRouter()
  const checkQuery = useQuery({
    queryKey: accountWithdrawalQueryKey(user?.id ?? null),
    queryFn: getWithdrawalCheck,
    enabled: open && user?.id !== undefined,
    retry: false,
  })
  const {
    error: submitError,
    isPending: isSubmitting,
    mutateAsync,
    reset: resetSubmit,
  } = useMutation({ mutationFn: withdrawAccount })
  const latestCheck = latestCheckFromError(submitError) ?? checkQuery.data ?? null

  const submit = async () => {
    await mutateAsync()
    await clearServerAccessToken().catch(() => undefined)
    queryClient.clear()
    clearAnalyzeWorkflowStorage()
    useAuthStore.getState().clearUser()
    router.replace('/')
    router.refresh()
  }

  useEffect(() => {
    if (!open && !isSubmitting) resetSubmit()
  }, [isSubmitting, open, resetSubmit])

  return {
    ...checkQuery,
    check: checkQuery.data ?? null,
    latestCheck,
    submit,
    isSubmitting,
    submitError,
    resetSubmit,
  }
}
