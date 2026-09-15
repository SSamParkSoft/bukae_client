'use client'

import { useQuery } from '@tanstack/react-query'
import { getUserPlan } from '@/lib/services/plan'
import { USER_PLAN_QUERY_KEY } from '@/lib/services/planQuery'
import { useAuthStore } from '@/store/useAuthStore'

export function useUserPlan() {
  const userId = useAuthStore((state) => state.user?.id ?? null)
  return useQuery({
    queryKey: [...USER_PLAN_QUERY_KEY, userId],
    queryFn: getUserPlan,
    enabled: userId !== null,
    staleTime: 30_000,
    retry: false,
  })
}
