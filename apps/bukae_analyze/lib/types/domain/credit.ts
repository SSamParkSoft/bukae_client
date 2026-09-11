export interface CreditSummary {
  balance: number
  planName: string
  membershipState: MembershipState
}

export type CreditOperation = 'ANALYSIS' | 'GENERATION'
export type CreditTier = 'ONE_MINUTE' | 'TWO_MINUTE' | 'THREE_MINUTE'

export interface CreditQuoteRequest {
  operation: CreditOperation
  durationSec?: number
}

export interface CreditQuote {
  operation: CreditOperation
  durationSec: number | null
  tier: CreditTier
  requiredCredits: number
}

export type CreditPlanName = 'beta' | 'pro'
export type MembershipState = 'BETA' | 'PRO' | 'RECOVERY_PENDING'
export type ProductCode = 'PRO_MONTHLY' | 'PRO_SIX_MONTH'
export type SubscriptionStatus =
  | 'ACTIVE'
  | 'CANCEL_SCHEDULED'
  | 'REFUND_PENDING'
  | 'REVIEW_REQUIRED'
  | 'ENDED'
  | 'REFUNDED'
export type SubscriptionPeriodStatus =
  | 'SCHEDULED'
  | 'GRANTED'
  | 'USED'
  | 'REFUND_PENDING'
  | 'REVIEW_REQUIRED'
  | 'REFUNDED'
export type TopUpEligibilityReason =
  | 'ELIGIBLE'
  | 'PURCHASE_DISABLED'
  | 'NO_CURRENT_SUBSCRIPTION'
  | 'SUBSCRIPTION_NOT_ELIGIBLE'

export interface CreditBucketAmounts {
  available: number
  reserved: number
  refundHeld: number
}

export interface CreditProduct {
  productCode: ProductCode
  priceKrw: number
  monthlyCredits: number
  termMonths: number
  periodCount: number
  refundPerPeriodKrw: number
  creditValidity: string
}

export interface CurrentSubscriptionPeriod {
  periodId: string
  periodIndex: number
  status: SubscriptionPeriodStatus
  periodStartAt: string
  periodEndAt: string
  creditAmount: number
}

export interface CreditSubscription {
  subscriptionId: string
  productCode: ProductCode
  status: SubscriptionStatus
  termMonths: number
  serviceStartAt: string
  serviceEndAt: string
  currentPeriod: CurrentSubscriptionPeriod | null
  cancellationScheduled: boolean
  cancellationRequestedAt: string | null
  cancellationEffectiveAt: string | null
}

export interface CreditAccount {
  balance: number
  planName: CreditPlanName
  membershipState: MembershipState
  purchaseEnabled: boolean
  topUpEligibility: {
    eligible: boolean
    reason: TopUpEligibilityReason
  }
  currentSubscription: CreditSubscription | null
  catalog: {
    policyVersion: string
    beta: { initialCredits: number }
    proMonthly: CreditProduct
    proSixMonth: CreditProduct
    topUp: {
      priceKrw: number
      credits: number
      creditValidity?: string
    }
  }
  bucketTotals: {
    beta: CreditBucketAmounts
    proPlan: CreditBucketAmounts
    topUp: CreditBucketAmounts
  }
  nearestExpiry: string | null
}
