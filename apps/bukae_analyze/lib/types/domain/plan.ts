export type PlanName = 'beta' | 'pro'
export type MembershipState = 'BETA' | 'PRO' | 'RECOVERY_PENDING'
export type PlanProductCode = 'PRO_MONTHLY' | 'PRO_SIX_MONTH'
export type PlanSubscriptionStatus =
  | 'ACTIVE'
  | 'CANCEL_SCHEDULED'
  | 'REFUND_PENDING'
  | 'REVIEW_REQUIRED'
  | 'ENDED'
  | 'REFUNDED'

export interface PlanProduct {
  productCode: PlanProductCode
  priceKrw: number
  termMonths: number
}

export interface PlanSubscription {
  subscriptionId: string
  productCode: PlanProductCode
  status: PlanSubscriptionStatus
  termMonths: number
  serviceStartAt: string
  serviceEndAt: string
  cancellationScheduled: boolean
  cancellationRequestedAt: string | null
  cancellationEffectiveAt: string | null
}

export interface UserPlan {
  planName: PlanName
  membershipState: MembershipState
  purchaseEnabled: boolean
  currentSubscription: PlanSubscription | null
  gift?: { startsAt: string; endsAt: string } | null
  catalog: {
    policyVersion: 'unlimited-v1'
    beta: { analysisLimit: number }
    proMonthly: PlanProduct
    proSixMonth: PlanProduct
  }
  betaTrial: {
    limit: number
    successful: number
    inFlight: number
    available: number
  }
  entitlements: {
    referenceAnalysis: boolean
    proFeatures: boolean
    adminAccess?: boolean
  }
}
