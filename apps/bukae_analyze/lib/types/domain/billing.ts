import type { ProductCode } from './credit'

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
  productCode: ProductCode
  status: PaymentTransactionStatus
  amountKrw: number
  grantedCredits: number
}

export type BillingRefundStatus = 'NONE' | 'PROCESSING' | 'COMPLETED' | 'REVIEW_REQUIRED'

export interface BillingTransactionSummary {
  paymentTransactionId: string
  productCode: ProductCode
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
