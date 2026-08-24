import type { CreditAccountDto } from '@/lib/types/api/credit'
import type { CreditAccount } from '@/lib/types/domain'

export function mapCreditAccount(dto: CreditAccountDto): CreditAccount {
  return {
    balance: dto.balance,
    planName: dto.planName,
    membershipState: dto.membershipState,
    purchaseEnabled: dto.purchaseEnabled,
    topUpEligibility: { ...dto.topUpEligibility },
    currentSubscription: dto.currentSubscription
      ? {
          ...dto.currentSubscription,
          currentPeriod: dto.currentSubscription.currentPeriod
            ? { ...dto.currentSubscription.currentPeriod }
            : null,
        }
      : null,
    catalog: {
      policyVersion: dto.catalog.policyVersion,
      beta: { ...dto.catalog.beta },
      proMonthly: { ...dto.catalog.proMonthly },
      proSixMonth: { ...dto.catalog.proSixMonth },
      topUp: { ...dto.catalog.topUp },
    },
    bucketTotals: {
      beta: { ...dto.bucketTotals.beta },
      proPlan: { ...dto.bucketTotals.proPlan },
      topUp: { ...dto.bucketTotals.topUp },
    },
    nearestExpiry: dto.nearestExpiry,
  }
}
