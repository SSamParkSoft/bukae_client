'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { CurrentUser } from '@/lib/services/auth'
import { useAuthStore } from '@/store/useAuthStore'
import { logout } from '@/lib/services/auth'
import { clearAnalyzeWorkflowStorage } from '@/lib/storage/analyzeWorkflowStorage'

export interface HeaderProfileState {
  name: string
  profileImageUrl: string | null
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
    isLoggingOut,
    handleLogout,
  }
}
