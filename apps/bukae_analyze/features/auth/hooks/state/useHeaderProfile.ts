'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'
import { logout } from '@/lib/services/auth'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { getCreditSummary } from '@/lib/services/credits'
import { CREDIT_SUMMARY_QUERY_KEY } from '@/lib/services/creditQuery'
import type { CreditSummaryDto } from '@/lib/types/api/credit'

export interface HeaderProfileState {
  name: string
  profileImageUrl: string | null
  creditSummary: CreditSummaryDto | null
  isCreditLoading: boolean
  isLoggingOut: boolean
  handleLogout: () => Promise<void>
}

export function useHeaderProfile(
  initialUser: CurrentUser | null = null
): HeaderProfileState {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const resolvedUser = user ?? initialUser
  const creditSummaryQuery = useQuery({
    queryKey: [...CREDIT_SUMMARY_QUERY_KEY, resolvedUser?.email ?? 'anonymous'],
    queryFn: getCreditSummary,
    enabled: Boolean(resolvedUser),
    staleTime: 30_000,
    retry: false,
  })

  const handleLogout = async () => {
    if (isLoggingOut) return

    setIsLoggingOut(true)
    const { clearUser } = useAuthStore.getState()

    clearAnalyzeWorkflowStorage()
    clearUser()
    await logout().catch(() => {})
    router.replace('/login')
  }

  return {
    name: resolvedUser?.name ?? '',
    profileImageUrl: resolvedUser?.profileImageUrl ?? null,
    creditSummary: creditSummaryQuery.data ?? null,
    isCreditLoading: creditSummaryQuery.isLoading,
    isLoggingOut,
    handleLogout,
  }
}
