import { z } from 'zod'

export const PaymentTransactionStatusSchema = z.enum([
  'CREATED',
  'PAID',
  'FAILED',
  'REFUND_PENDING',
  'REFUNDED',
  'REVIEW_REQUIRED',
])

const BillingDateTimeSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/,
  'Expected an offset-free ISO local date-time'
)

export const BillingRefundStatusSchema = z.enum([
  'NONE',
  'PROCESSING',
  'COMPLETED',
  'REVIEW_REQUIRED',
])

export const SubscriptionPurchaseResponseSchema = z.object({
  paymentTransactionId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  productCode: z.enum(['PRO_MONTHLY', 'PRO_SIX_MONTH']),
  status: PaymentTransactionStatusSchema,
  amountKrw: z.number().int().positive(),
  grantedCredits: z.number().int().positive(),
})

export const BillingTransactionSummarySchema = z.object({
  paymentTransactionId: z.string().uuid(),
  productCode: z.enum(['PRO_MONTHLY', 'PRO_SIX_MONTH']),
  status: PaymentTransactionStatusSchema,
  amountKrw: z.number().int().nonnegative(),
  currency: z.literal('KRW'),
  paidAt: BillingDateTimeSchema.nullable(),
  createdAt: BillingDateTimeSchema,
  testPayment: z.boolean(),
})

export const BillingTransactionDetailSchema = BillingTransactionSummarySchema.extend({
  displayReference: z.string().regex(/^BKA-[A-F0-9]{8}$/),
  statusChangedAt: BillingDateTimeSchema,
  serviceStartAt: BillingDateTimeSchema.nullable(),
  serviceEndAt: BillingDateTimeSchema.nullable(),
  refundedAmountKrw: z.number().int().nonnegative(),
  remainingAmountKrw: z.number().int().nonnegative(),
  refundStatus: BillingRefundStatusSchema,
  receiptUrl: z.string().url().startsWith('https://').nullable(),
})

export const BillingTransactionPageSchema = z.object({
  items: z.array(BillingTransactionSummarySchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  totalElements: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasPrevious: z.boolean(),
  hasNext: z.boolean(),
})

export type SubscriptionPurchaseResponseDto = z.infer<typeof SubscriptionPurchaseResponseSchema>
export type BillingTransactionSummaryDto = z.infer<typeof BillingTransactionSummarySchema>
export type BillingTransactionDetailDto = z.infer<typeof BillingTransactionDetailSchema>
export type BillingTransactionPageDto = z.infer<typeof BillingTransactionPageSchema>
