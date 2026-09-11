import { z } from 'zod'

export const MembershipStateSchema = z.enum(['BETA', 'PRO', 'RECOVERY_PENDING'])

export const CreditSummarySchema = z.object({
  balance: z.number(),
  planName: z.string(),
  membershipState: MembershipStateSchema,
})

export type CreditSummaryDto = z.infer<typeof CreditSummarySchema>

export const CreditOperationSchema = z.enum(['ANALYSIS', 'GENERATION'])
export const CreditTierSchema = z.enum(['ONE_MINUTE', 'TWO_MINUTE', 'THREE_MINUTE'])

export const CreditQuoteSchema = z.object({
  operation: CreditOperationSchema,
  durationSec: z.number().positive().max(180).nullable(),
  tier: CreditTierSchema,
  requiredCredits: z.number().int().nonnegative(),
})

export type CreditQuoteDto = z.infer<typeof CreditQuoteSchema>

export const CreditPlanNameSchema = z.enum(['beta', 'pro'])
export const ProductCodeSchema = z.enum(['PRO_MONTHLY', 'PRO_SIX_MONTH'])
export const SubscriptionStatusSchema = z.enum([
  'ACTIVE',
  'CANCEL_SCHEDULED',
  'REFUND_PENDING',
  'REVIEW_REQUIRED',
  'ENDED',
  'REFUNDED',
])
export const SubscriptionPeriodStatusSchema = z.enum([
  'SCHEDULED',
  'GRANTED',
  'USED',
  'REFUND_PENDING',
  'REVIEW_REQUIRED',
  'REFUNDED',
])
export const TopUpEligibilityReasonSchema = z.enum([
  'ELIGIBLE',
  'PURCHASE_DISABLED',
  'NO_CURRENT_SUBSCRIPTION',
  'SUBSCRIPTION_NOT_ELIGIBLE',
])

const LocalDateTimeSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/,
  'Expected an offset-free ISO local date-time'
)
const JavaPeriodSchema = z.string().regex(
  /^P(?=\d|T)(?:\d+Y)?(?:\d+M)?(?:\d+D)?$/,
  'Expected a Java Period string such as P3M'
)
const BucketAmountsSchema = z.object({
  available: z.number().int().nonnegative(),
  reserved: z.number().int().nonnegative(),
  refundHeld: z.number().int().nonnegative(),
})
const ProProductSchema = z.object({
  productCode: ProductCodeSchema,
  priceKrw: z.number().int().nonnegative(),
  monthlyCredits: z.number().int().nonnegative(),
  termMonths: z.number().int().positive(),
  periodCount: z.number().int().positive(),
  refundPerPeriodKrw: z.number().int().nonnegative(),
  creditValidity: JavaPeriodSchema,
})
const CurrentSubscriptionPeriodSchema = z.object({
  periodId: z.string().uuid(),
  periodIndex: z.number().int().positive(),
  status: SubscriptionPeriodStatusSchema,
  periodStartAt: LocalDateTimeSchema,
  periodEndAt: LocalDateTimeSchema,
  creditAmount: z.number().int().nonnegative(),
})
const SubscriptionSnapshotSchema = z.object({
  subscriptionId: z.string().uuid(),
  productCode: ProductCodeSchema,
  status: SubscriptionStatusSchema,
  termMonths: z.number().int().positive(),
  serviceStartAt: LocalDateTimeSchema,
  serviceEndAt: LocalDateTimeSchema,
  currentPeriod: CurrentSubscriptionPeriodSchema.nullable(),
  cancellationScheduled: z.boolean(),
  cancellationRequestedAt: LocalDateTimeSchema.nullable(),
  cancellationEffectiveAt: LocalDateTimeSchema.nullable(),
})

export const CreditAccountSchema = z.object({
  balance: z.number().int().nonnegative(),
  planName: CreditPlanNameSchema,
  membershipState: MembershipStateSchema,
  purchaseEnabled: z.boolean(),
  topUpEligibility: z.object({
    eligible: z.boolean(),
    reason: TopUpEligibilityReasonSchema,
  }),
  currentSubscription: SubscriptionSnapshotSchema.nullable(),
  catalog: z.object({
    policyVersion: z.string().min(1),
    beta: z.object({ initialCredits: z.number().int().nonnegative() }),
    proMonthly: ProProductSchema,
    proSixMonth: ProProductSchema,
    topUp: z.object({
      priceKrw: z.number().int().nonnegative(),
      credits: z.number().int().nonnegative(),
      creditValidity: JavaPeriodSchema.optional(),
    }),
  }),
  bucketTotals: z.object({
    beta: BucketAmountsSchema,
    proPlan: BucketAmountsSchema,
    topUp: BucketAmountsSchema,
  }),
  nearestExpiry: LocalDateTimeSchema.nullable(),
})

export type CreditAccountDto = z.infer<typeof CreditAccountSchema>
