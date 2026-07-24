import { z } from 'zod'

export const AccountWithdrawalCheckSchema = z.object({
  allowed: z.boolean(),
  code: z.enum(['ACCOUNT_WITHDRAWAL_ALLOWED', 'ACCOUNT_WITHDRAWAL_BLOCKED']),
  blockers: z.array(z.object({
    code: z.string().min(1),
    message: z.string().min(1),
  })),
})

export type AccountWithdrawalCheckDto = z.infer<typeof AccountWithdrawalCheckSchema>
