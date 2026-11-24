import type { UserPlan } from '@/lib/types/domain/plan'

export function getPlanGift(plan: UserPlan | undefined) {
  if (!plan?.gift) return null

  // The plan API resolves access in Seoul time. A scheduled gift can coexist with a paid subscription.
  const onlyGift = plan.membershipState === 'PRO' && plan.currentSubscription === null
  const date = (value: string) => value.slice(0, 10).replaceAll('-', '.')
  return {
    onlyGift,
    periodLabel: `선물 이용 기간 ${date(plan.gift.startsAt)} ~ ${date(plan.gift.endsAt)}`,
  }
}
