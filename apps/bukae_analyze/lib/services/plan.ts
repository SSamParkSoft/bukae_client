import { UserPlanSchema } from '@/lib/types/api/plan'
import type { UserPlan } from '@/lib/types/domain/plan'
import { mapUserPlan } from '@/lib/services/mappers/planMapper'
import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'

export async function getUserPlan(): Promise<UserPlan> {
  const response = await apiFetch(API_ENDPOINTS.users.plan, { cache: 'no-store' })
  await throwServiceResponseError(response, '요금제 조회 실패')
  return mapUserPlan(UserPlanSchema.parse(await response.json()))
}
