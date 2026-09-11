import { describe, expect, it } from 'vitest'
import { CreditAccountSchema } from '@/lib/types/api/credit'
import { mapCreditAccount } from './creditAccountMapper'

const accountFixture = {
  balance: 9_000,
  planName: 'pro',
  membershipState: 'PRO',
  purchaseEnabled: false,
  topUpEligibility: { eligible: false, reason: 'PURCHASE_DISABLED' },
  currentSubscription: {
    subscriptionId: '11111111-1111-4111-8111-111111111111',
    productCode: 'PRO_SIX_MONTH',
    status: 'CANCEL_SCHEDULED',
    termMonths: 6,
    serviceStartAt: '2026-07-14T12:00:00',
    serviceEndAt: '2027-01-14T12:00:00',
    currentPeriod: {
      periodId: '22222222-2222-4222-8222-222222222222',
      periodIndex: 1,
      status: 'GRANTED',
      periodStartAt: '2026-07-14T12:00:00',
      periodEndAt: '2026-08-14T12:00:00',
      creditAmount: 7_000,
    },
    cancellationScheduled: true,
    cancellationRequestedAt: '2026-07-20T12:00:00',
    cancellationEffectiveAt: '2027-01-14T12:00:00',
  },
  catalog: {
    policyVersion: 'v1',
    beta: { initialCredits: 3_000 },
    proMonthly: {
      productCode: 'PRO_MONTHLY',
      priceKrw: 13_800,
      monthlyCredits: 7_000,
      termMonths: 1,
      periodCount: 1,
      refundPerPeriodKrw: 0,
      creditValidity: 'P3M',
    },
    proSixMonth: {
      productCode: 'PRO_SIX_MONTH',
      priceKrw: 41_400,
      monthlyCredits: 7_000,
      termMonths: 6,
      periodCount: 6,
      refundPerPeriodKrw: 6_900,
      creditValidity: 'P3M',
    },
    topUp: {
      priceKrw: 9_900,
      credits: 7_000,
      creditValidity: 'P1M',
    },
  },
  bucketTotals: {
    beta: { available: 2_000, reserved: 0, refundHeld: 0 },
    proPlan: { available: 6_000, reserved: 1_000, refundHeld: 0 },
    topUp: { available: 1_000, reserved: 0, refundHeld: 0 },
  },
  nearestExpiry: '2026-10-14T12:00:00',
} as const

describe('creditAccountMapper', () => {
  it('validates and maps the complete account contract without converting local timestamps', () => {
    const account = mapCreditAccount(CreditAccountSchema.parse(accountFixture))

    expect(account.currentSubscription?.status).toBe('CANCEL_SCHEDULED')
    expect(account.currentSubscription?.serviceEndAt).toBe('2027-01-14T12:00:00')
    expect(account.catalog.proSixMonth.creditValidity).toBe('P3M')
    expect(account.catalog.topUp).toEqual({
      priceKrw: 9_900,
      credits: 7_000,
      creditValidity: 'P1M',
    })
    expect(account.bucketTotals.proPlan).toEqual({ available: 6_000, reserved: 1_000, refundHeld: 0 })
  })

  it('preserves nullable subscription, current period, and expiry fields', () => {
    const account = mapCreditAccount(CreditAccountSchema.parse({
      ...accountFixture,
      planName: 'beta',
      membershipState: 'BETA',
      currentSubscription: null,
      nearestExpiry: null,
    }))

    expect(account.currentSubscription).toBeNull()
    expect(account.nearestExpiry).toBeNull()
  })

  it('accepts a legacy top-up catalog without the additive fields', () => {
    const account = mapCreditAccount(CreditAccountSchema.parse({
      ...accountFixture,
      catalog: { ...accountFixture.catalog, topUp: { priceKrw: 9_900, credits: 7_000 } },
    }))

    expect(account.catalog.topUp).toEqual({ priceKrw: 9_900, credits: 7_000 })
  })

  it('rejects enum drift and non-Period credit validity', () => {
    expect(() => CreditAccountSchema.parse({
      ...accountFixture,
      topUpEligibility: { eligible: false, reason: 'UNKNOWN' },
    })).toThrow()
    expect(() => CreditAccountSchema.parse({
      ...accountFixture,
      catalog: {
        ...accountFixture.catalog,
        proMonthly: { ...accountFixture.catalog.proMonthly, creditValidity: '3 months' },
      },
    })).toThrow()
  })

})
