import type { UserPlanDto } from '@/lib/types/api/plan'
import type { UserPlan } from '@/lib/types/domain/plan'

export function mapUserPlan(dto: UserPlanDto): UserPlan {
  return dto
}
