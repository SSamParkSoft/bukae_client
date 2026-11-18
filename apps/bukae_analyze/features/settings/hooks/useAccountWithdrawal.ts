'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AccountWithdrawalConflictError,
  getWithdrawalCheck,
  withdrawAccount,
} from '@/lib/services/accountWithdrawal'
import { clearServerAccessToken } from '@/lib/services/authSession'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { cleanupWithdrawnFeedback } from '@/lib/storage/feedbackOutbox'
import type { AccountWithdrawalCheck } from '@/lib/types/domain/accountWithdrawal'
import { useAuthStore } from '@/store/useAuthStore'

export function accountWithdrawalQueryKey(userId: string | null) {
  return ['account-withdrawal-check', userId] as const
}

function latestCheckFromError(error: unknown): AccountWithdrawalCheck | null {
  return error instanceof AccountWithdrawalConflictError ? error.check : null
}

export function useAccountWithdrawal(open: boolean, expectedUserId?: string | null) {
  const user = useAuthStore((state) => state.user)
  const owner = expectedUserId === undefined ? user?.id : expectedUserId
  const canSubmit = Boolean(owner && owner === user?.id)
  const queryClient = useQueryClient()
  const router = useRouter()
  const checkQuery = useQuery({
    queryKey: accountWithdrawalQueryKey(owner ?? null),
    queryFn: getWithdrawalCheck,
    enabled: open && canSubmit,
    retry: false,
  })
  const {
    error: submitError,
    isPending: isMutationPending,
    mutateAsync,
    reset: resetSubmit,
  } = useMutation({ mutationFn: withdrawAccount })
  const submitFlightRef = useRef<Promise<void> | null>(null)
  const [isCleanupPending, setIsCleanupPending] = useState(false)
  const latestCheck = latestCheckFromError(submitError) ?? checkQuery.data ?? null

  const submit = async () => {
    if (submitFlightRef.current) return submitFlightRef.current

    const currentAuth = useAuthStore.getState()
    if (!open || !owner || currentAuth.sessionInvalidated || currentAuth.user?.id !== owner) {
      throw new Error('탈퇴할 계정이 변경되었습니다.')
    }
    setIsCleanupPending(true)
    let deleteSucceeded = false
    const flight = (async () => {
      try {
        await mutateAsync(owner)
        deleteSucceeded = true
        const active = useAuthStore.getState()
        if (active.sessionGeneration !== currentAuth.sessionGeneration || active.user?.id !== owner) {
          await cleanupWithdrawnFeedback(owner).catch(() => undefined)
          submitFlightRef.current = null
          setIsCleanupPending(false)
          return
        }
        useAuthStore.getState().clearUser()
        // Invalidate the sender before deleting this account's local pending feedback.
        await Promise.all([
          clearServerAccessToken().catch(() => undefined),
          cleanupWithdrawnFeedback(owner).catch(() => undefined),
        ])
        useAuthStore.getState().clearUser()
        queryClient.clear()
        clearAnalyzeWorkflowStorage()
        router.replace('/')
        router.refresh()
      } catch (error) {
        if (!deleteSucceeded) {
          submitFlightRef.current = null
          setIsCleanupPending(false)
        }
        throw error
      }
    })()
    submitFlightRef.current = flight
    return flight
  }

  const isSubmitting = isMutationPending || isCleanupPending

  useEffect(() => {
    if (!open && !isSubmitting) resetSubmit()
  }, [isSubmitting, open, resetSubmit])

  return {
    ...checkQuery,
    check: checkQuery.data ?? null,
    latestCheck,
    submit,
    isSubmitting,
    canSubmit,
    submitError,
    resetSubmit,
  }
}
