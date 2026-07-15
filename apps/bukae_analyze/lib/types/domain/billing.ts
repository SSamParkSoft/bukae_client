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
