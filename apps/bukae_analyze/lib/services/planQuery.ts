import type { QueryClient } from '@tanstack/react-query'

export const USER_PLAN_QUERY_KEY = ['user-plan'] as const

export function invalidateUserPlan(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: USER_PLAN_QUERY_KEY })
}

export async function invalidateAccountRecoveryCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    invalidateUserPlan(queryClient),
    queryClient.invalidateQueries({ queryKey: ['billing-subscription'] }),
  ])
}
