import { z } from 'zod'

export const PlanNameSchema = z.enum(['beta', 'pro'])
export const MembershipStateSchema = z.enum(['BETA', 'PRO', 'RECOVERY_PENDING'])
export const PlanProductCodeSchema = z.enum(['PRO_MONTHLY', 'PRO_SIX_MONTH'])
export const PlanSubscriptionStatusSchema = z.enum([
  'ACTIVE',
  'CANCEL_SCHEDULED',
  'REFUND_PENDING',
  'REVIEW_REQUIRED',
  'ENDED',
  'REFUNDED',
])

const LocalDateTimeSchema = z.string().regex(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/,
  'Expected an offset-free ISO local date-time',
)

const PlanProductSchema = z.object({
  productCode: PlanProductCodeSchema,
  priceKrw: z.number().int().nonnegative(),
  termMonths: z.number().int().positive(),
}).strict()

const PlanSubscriptionSchema = z.object({
  subscriptionId: z.string().uuid(),
  productCode: PlanProductCodeSchema,
  status: PlanSubscriptionStatusSchema,
  termMonths: z.number().int().positive(),
  serviceStartAt: LocalDateTimeSchema,
  serviceEndAt: LocalDateTimeSchema,
  cancellationScheduled: z.boolean(),
  cancellationRequestedAt: LocalDateTimeSchema.nullable(),
  cancellationEffectiveAt: LocalDateTimeSchema.nullable(),
}).strict()

export const UserPlanSchema = z.object({
  planName: PlanNameSchema,
  membershipState: MembershipStateSchema,
  purchaseEnabled: z.boolean(),
  currentSubscription: PlanSubscriptionSchema.nullable(),
  gift: z.object({
    startsAt: LocalDateTimeSchema,
    endsAt: LocalDateTimeSchema,
  }).strict().nullish(),
  catalog: z.object({
    policyVersion: z.literal('unlimited-v1'),
    beta: z.object({ analysisLimit: z.number().int().nonnegative() }).strict(),
    proMonthly: PlanProductSchema,
    proSixMonth: PlanProductSchema,
  }).strict(),
  betaTrial: z.object({
    limit: z.number().int().nonnegative(),
    successful: z.number().int().nonnegative(),
    inFlight: z.number().int().nonnegative(),
    available: z.number().int().nonnegative(),
  }).strict(),
  entitlements: z.object({
    referenceAnalysis: z.boolean(),
    proFeatures: z.boolean(),
    adminAccess: z.boolean().default(false),
  }).strict(),
}).strict()

export type UserPlanDto = z.infer<typeof UserPlanSchema>
