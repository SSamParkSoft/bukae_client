import { z } from 'zod'

export const PaymentTransactionStatusSchema = z.enum([
  'CREATED',
  'PAID',
  'FAILED',
  'REFUND_PENDING',
  'REFUNDED',
  'REVIEW_REQUIRED',
])

export const BillingProductCodeSchema = z.enum([
  'PRO_MONTHLY',
  'PRO_SIX_MONTH',
  'TOP_UP_7000',
])

export const BillingCheckoutFlowSchema = z.enum(['BILLING_AUTH', 'ONE_TIME_PAYMENT'])
export const BillingCheckoutStatusSchema = z.enum([
  'CREATED',
  'AUTHENTICATED',
  'CONFIRMING',
  'PAID',
  'FAILED',
  'REVIEW_REQUIRED',
  'EXPIRED',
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

const BillingCheckoutExpirySchema = z.string().datetime({ offset: true })

export const BillingCheckoutSessionSchema = z.object({
  checkoutSessionId: z.string().uuid(),
  provider: z.literal('TOSS_PAYMENTS'),
  flow: BillingCheckoutFlowSchema,
  clientKey: z.string().min(1),
  customerKey: z.string().min(1),
  orderId: z.string().min(1).nullable(),
  orderName: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.literal('KRW'),
  successUrl: z.string().url(),
  failUrl: z.string().url(),
  expiresAt: BillingCheckoutExpirySchema,
})

export const BillingCheckoutStatusResponseSchema = z.object({
  checkoutSessionId: z.string().uuid(),
  status: BillingCheckoutStatusSchema,
  paymentTransactionId: z.string().uuid().nullable().optional(),
  subscriptionId: z.string().uuid().nullable().optional(),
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
export type BillingCheckoutSessionDto = z.infer<typeof BillingCheckoutSessionSchema>
export type BillingCheckoutStatusResponseDto = z.infer<typeof BillingCheckoutStatusResponseSchema>
export type BillingTransactionSummaryDto = z.infer<typeof BillingTransactionSummarySchema>
export type BillingTransactionDetailDto = z.infer<typeof BillingTransactionDetailSchema>
export type BillingTransactionPageDto = z.infer<typeof BillingTransactionPageSchema>
