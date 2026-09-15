import type { MembershipState, PlanProductCode, PlanSubscriptionStatus } from './plan'

export type BillingProductCode = PlanProductCode
export type BillingProvider = 'TOSS'
export type BillingCheckoutFlow = 'BILLING_AUTH'
export type BillingCheckoutStatus =
  | 'CREATED'
  | 'AUTHENTICATED'
  | 'CONFIRMING'
  | 'PAID'
  | 'FAILED'
  | 'REVIEW_REQUIRED'
  | 'EXPIRED'

export interface BillingCheckoutSession {
  checkoutSessionId: string
  provider: BillingProvider
  flow: BillingCheckoutFlow
  clientKey: string
  customerKey: string
  orderId: string | null
  orderName: string
  amount: number
  currency: 'KRW'
  successUrl: string
  failUrl: string
  expiresAt: string
}

export interface BillingCheckoutStatusResult {
  checkoutSessionId: string
  status: BillingCheckoutStatus
  paymentTransactionId?: string | null
  subscriptionId?: string | null
}

export type PaymentTransactionStatus =
  | 'CREATED'
  | 'PAID'
  | 'FAILED'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'REVIEW_REQUIRED'

export interface SubscriptionPurchaseResult {
  paymentTransactionId: string
  subscriptionId: string
  productCode: PlanProductCode
  status: PaymentTransactionStatus
  amountKrw: number
}

export type BillingRefundStatus = 'NONE' | 'PROCESSING' | 'COMPLETED' | 'REVIEW_REQUIRED'

export interface BillingRefund {
  amountKrw: number
  status: BillingRefundStatus
  reviewReason: string | null
}

export interface BillingRefundQuote {
  eligible: boolean
  amountKrw: number
  reason: string | null
}

export interface BillingPaymentMethod {
  paymentMethodId: string
  provider: string
  status: string
  cardCompany: string | null
  cardNumberMasked: string | null
  reRegistrationRequired: boolean
}

export interface BillingSubscription {
  subscriptionId: string
  productCode: BillingProductCode
  status: PlanSubscriptionStatus
  membershipState: MembershipState
  serviceEndAt: string
  nextBillingAt: string | null
  cancellationScheduled: boolean
  cancellationRequestedAt: string | null
  cancellationEffectiveAt: string | null
  paymentMethod: BillingPaymentMethod | null
  refund: BillingRefund
  reRegistrationRequired: boolean
}

export interface BillingPaymentMethodDeletionResult {
  paymentMethodId: string
  status: string
  reRegistrationRequired: boolean
  reviewReason: string | null
}

export interface BillingTransactionSummary {
  paymentTransactionId: string
  productCode: BillingProductCode
  productLabel: string
  status: PaymentTransactionStatus
  amountKrw: number
  currency: 'KRW'
  paidAt: string | null
  createdAt: string
  testPayment: boolean
}

export interface BillingTransactionDetail extends BillingTransactionSummary {
  displayReference: string
  statusChangedAt: string
  serviceStartAt: string | null
  serviceEndAt: string | null
  refundedAmountKrw: number
  remainingAmountKrw: number
  refundStatus: BillingRefundStatus
  receiptUrl: string | null
}

export interface BillingTransactionPage {
  items: BillingTransactionSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}
