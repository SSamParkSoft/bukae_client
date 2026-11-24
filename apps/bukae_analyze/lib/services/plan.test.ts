import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UserPlanSchema } from '@/lib/types/api/plan'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('./apiClient', () => ({ apiFetch }))

import { getUserPlan } from './plan'

const plan = {
  planName: 'beta',
  membershipState: 'BETA',
  purchaseEnabled: true,
  currentSubscription: null,
  catalog: {
    policyVersion: 'unlimited-v1',
    beta: { analysisLimit: 2 },
    proMonthly: { productCode: 'PRO_MONTHLY', priceKrw: 15_900, termMonths: 1 },
    proSixMonth: { productCode: 'PRO_SIX_MONTH', priceKrw: 59_400, termMonths: 6 },
  },
  betaTrial: { limit: 2, successful: 1, inFlight: 0, available: 1 },
  entitlements: { referenceAnalysis: true, proFeatures: false },
} as const

describe('plan service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('loads the unlimited user plan contract', async () => {
    apiFetch.mockResolvedValue(Response.json(plan))
    await expect(getUserPlan()).resolves.toEqual({
      ...plan,
      entitlements: { ...plan.entitlements, adminAccess: false },
    })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/user/plan?includeGift=true', { cache: 'no-store' })
  })

  it('preserves explicit admin access from the plan contract', async () => {
    const adminPlan = {
      ...plan,
      entitlements: { referenceAnalysis: true, proFeatures: true, adminAccess: true },
    }
    apiFetch.mockResolvedValue(Response.json(adminPlan))
    await expect(getUserPlan()).resolves.toEqual(adminPlan)
  })

  it('preserves the gift period without requiring a paid subscription', async () => {
    const gift = { startsAt: '2026-11-24T12:00:00', endsAt: '2026-12-24T12:00:00' }
    apiFetch.mockResolvedValue(Response.json({ ...plan, planName: 'pro', membershipState: 'PRO', gift }))

    await expect(getUserPlan()).resolves.toMatchObject({ membershipState: 'PRO', currentSubscription: null, gift })
    expect(UserPlanSchema.safeParse({ ...plan, gift: null }).success).toBe(true)
  })

  it('rejects removed ledger and period fields', () => {
    expect(UserPlanSchema.safeParse({ ...plan, balance: 1000 }).success).toBe(false)
    expect(UserPlanSchema.safeParse({ ...plan, unexpectedField: true }).success).toBe(false)
  })
})
