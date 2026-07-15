import { z } from 'zod'

export const PaymentTransactionStatusSchema = z.enum([
  'CREATED',
  'PAID',
  'FAILED',
  'REFUND_PENDING',
  'REFUNDED',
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

export type SubscriptionPurchaseResponseDto = z.infer<typeof SubscriptionPurchaseResponseSchema>
