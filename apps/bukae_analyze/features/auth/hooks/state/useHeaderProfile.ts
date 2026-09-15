'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'
import { logout } from '@/lib/services/auth'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'
import { clearHomeEntranceSeen } from '@/lib/storage/homeEntranceStorage'
import { getUserPlan } from '@/lib/services/plan'
import { USER_PLAN_QUERY_KEY } from '@/lib/services/planQuery'

export interface HeaderProfileState {
  name: string
  email: string | null
  profileImageUrl: string | null
  planLabel: 'beta' | 'pro' | null
  isLoggingOut: boolean
  handleLogout: () => Promise<void>
}

export function useHeaderProfile(
  initialUser: CurrentUser | null = null
): HeaderProfileState {
  const router = useRouter()
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const sessionInvalidated = useAuthStore((s) => s.sessionInvalidated)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const resolvedUser = sessionInvalidated ? null : user ?? initialUser
  const planQuery = useQuery({
    queryKey: [...USER_PLAN_QUERY_KEY, resolvedUser?.id ?? 'anonymous'],
    queryFn: getUserPlan,
    enabled: Boolean(resolvedUser),
    staleTime: 30_000,
    retry: false,
  })

  const handleLogout = async () => {
    if (isLoggingOut) return

    setIsLoggingOut(true)
    const { clearUser } = useAuthStore.getState()

    clearAnalyzeWorkflowStorage()
    queryClient.clear()
    clearUser()
    await logout().catch(() => {})
    clearHomeEntranceSeen()
    router.replace('/login')
  }

  return {
    name: resolvedUser?.name ?? '',
    email: resolvedUser?.email ?? null,
    profileImageUrl: resolvedUser?.profileImageUrl ?? null,
    planLabel: planQuery.data?.planName ?? null,
    isLoggingOut,
    handleLogout,
  }
}
