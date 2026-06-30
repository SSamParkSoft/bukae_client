'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'
import { logout } from '@/lib/services/auth'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { getCreditSummary } from '@/lib/services/credits'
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
  const [creditSummary, setCreditSummary] = useState<CreditSummaryDto | null>(null)
  const resolvedUser = user ?? initialUser

  useEffect(() => {
    if (!resolvedUser) return

    let cancelled = false
    void getCreditSummary()
      .then((summary) => {
        if (!cancelled) setCreditSummary(summary)
      })
      .catch(() => {
        if (!cancelled) setCreditSummary(null)
      })

    return () => {
      cancelled = true
    }
  }, [resolvedUser])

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
    creditSummary,
    isCreditLoading: false,
    isLoggingOut,
    handleLogout,
  }
}
