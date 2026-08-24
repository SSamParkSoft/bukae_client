import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))
vi.mock('./apiError', () => ({ throwServiceResponseError: vi.fn() }))

import { getCreditAccount } from './creditAccount'

describe('getCreditAccount', () => {
  beforeEach(() => apiFetch.mockReset())

  it('requests the authenticated account projection', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      balance: 3_000,
      planName: 'beta',
      membershipState: 'BETA',
      purchaseEnabled: false,
      topUpEligibility: { eligible: false, reason: 'PURCHASE_DISABLED' },
      currentSubscription: null,
      catalog: {
        policyVersion: 'v1',
        beta: { initialCredits: 3_000 },
        proMonthly: {
          productCode: 'PRO_MONTHLY', priceKrw: 13_800, monthlyCredits: 7_000,
          termMonths: 1, periodCount: 1, refundPerPeriodKrw: 0, creditValidity: 'P3M',
        },
        proSixMonth: {
          productCode: 'PRO_SIX_MONTH', priceKrw: 41_400, monthlyCredits: 7_000,
          termMonths: 6, periodCount: 6, refundPerPeriodKrw: 6_900, creditValidity: 'P3M',
        },
        topUp: { priceKrw: 9_900, credits: 7_000 },
      },
      bucketTotals: {
        beta: { available: 3_000, reserved: 0, refundHeld: 0 },
        proPlan: { available: 0, reserved: 0, refundHeld: 0 },
        topUp: { available: 0, reserved: 0, refundHeld: 0 },
      },
      nearestExpiry: null,
    })))

    await expect(getCreditAccount()).resolves.toMatchObject({
      balance: 3_000,
      planName: 'beta',
      membershipState: 'BETA',
      currentSubscription: null,
    })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/user/credit/account')
  })
})
