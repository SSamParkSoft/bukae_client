import { describe, expect, it } from 'vitest'
import type { CreditAccount } from '@/lib/types/domain'
import { createCreditAccountViewModel } from './createCreditAccountViewModel'

function account(overrides: Partial<CreditAccount> = {}): CreditAccount {
  return {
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
        productCode: 'PRO_MONTHLY', priceKrw: 15_900, monthlyCredits: 8_000,
        termMonths: 1, periodCount: 1, refundPerPeriodKrw: 15_900, creditValidity: 'P3M',
      },
      proSixMonth: {
        productCode: 'PRO_SIX_MONTH', priceKrw: 59_400, monthlyCredits: 8_000,
        termMonths: 6, periodCount: 6, refundPerPeriodKrw: 9_900, creditValidity: 'P3M',
      },
      topUp: {
        priceKrw: 11_000,
        credits: 8_000,
        creditValidity: 'P1M',
      },
    },
    bucketTotals: {
      beta: { available: 3_000, reserved: 0, refundHeld: 0 },
      proPlan: { available: 0, reserved: 0, refundHeld: 0 },
      topUp: { available: 0, reserved: 0, refundHeld: 0 },
    },
    nearestExpiry: null,
    ...overrides,
  }
}

describe('createCreditAccountViewModel', () => {
  it('models a beta account with a supported Pro link only when purchase is enabled', () => {
    const viewModel = createCreditAccountViewModel(account({ purchaseEnabled: true }))

    expect(viewModel.accountState).toBe('BETA_OR_NO_CURRENT')
    expect(viewModel.planLabel).toBe('beta')
    expect(viewModel.betaInitialCreditsLabel).toBe('3,000')
    expect(viewModel.subscriptionAction).toEqual({ href: '/pricing', label: 'Pro 구독하기' })
    expect(createCreditAccountViewModel(account()).subscriptionAction).toBeNull()
    expect(viewModel.topUpAction).toBeNull()
    expect(viewModel.topUpAvailabilityLabel).toBe('Pro 전용')
  })

  it('models active and cancel-scheduled Pro independently', () => {
    const active = createCreditAccountViewModel(account({
      planName: 'pro',
      membershipState: 'PRO',
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_MONTHLY', status: 'ACTIVE', termMonths: 1,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2026-08-14T12:00:00',
        currentPeriod: {
          periodId: 'period', periodIndex: 1, status: 'GRANTED',
          periodStartAt: '2026-07-14T12:00:00', periodEndAt: '2026-08-14T12:00:00',
          creditAmount: 7_000,
        }, cancellationScheduled: false,
        cancellationRequestedAt: null, cancellationEffectiveAt: null,
      },
    }))
    const scheduled = createCreditAccountViewModel(account({
      planName: 'pro',
      membershipState: 'PRO',
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_SIX_MONTH', status: 'CANCEL_SCHEDULED', termMonths: 6,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2027-01-14T12:00:00',
        currentPeriod: null, cancellationScheduled: true,
        cancellationRequestedAt: '2026-07-20T12:00:00',
        cancellationEffectiveAt: '2027-01-14T12:00:00',
      },
    }))

    expect(active.accountState).toBe('PRO_ACTIVE')
    expect(active.topUpAvailabilityLabel).toBe('충전 준비 중')
    expect(active.currentPeriodLabel).toBe('1회차 · 2026.07.14 ~ 2026.08.14')
    expect(scheduled.accountState).toBe('PRO_CANCEL_SCHEDULED')
    expect(scheduled.subscriptionDescription).toContain('2027.01.14')
    expect(scheduled.subscriptionDescription).toContain('크레딧 충전')
  })

  it('uses only server catalog values for product labels', () => {
    const viewModel = createCreditAccountViewModel(account())

    expect(viewModel.products.monthly.priceLabel).toBe('15,900원')
    expect(viewModel.products.monthly.creditLabel).toBe('매월 8,000 크레딧')
    expect(viewModel.products.sixMonth.priceLabel).toBe('59,400원 일시 결제')
    expect(viewModel.products.sixMonth.monthlyEquivalentLabel).toBe('월 환산 9,900원')
    expect(viewModel.products.sixMonth.discountLabel).toBe('월간 대비 38% 할인')
    expect(viewModel.topUp.priceLabel).toBe('11,000원')
    expect(viewModel.topUp.creditLabel).toBe('8,000 크레딧')
    expect(viewModel.topUp.expiryLabel).toBe('결제일 기준 1개월 후 소멸 · 이월되지 않아요. 다음 달 같은 날짜가 없으면 말일 기준.')
  })

  it('describes Pro P1M validity as period-end expiry without carryover', () => {
    const viewModel = createCreditAccountViewModel(account({
      catalog: {
        ...account().catalog,
        proMonthly: { ...account().catalog.proMonthly, creditValidity: 'P1M' },
        proSixMonth: { ...account().catalog.proSixMonth, creditValidity: 'P1M' },
      },
    }))

    expect(viewModel.products.monthly.creditValidityLabel).toBe('매 회차 종료 시 소멸 · 이월 없음')
    expect(viewModel.products.sixMonth.creditValidityLabel).toBe('매 회차 종료 시 소멸 · 이월 없음')
  })

  it('does not invent top-up expiry for an older catalog payload', () => {
    const legacy = account({
      catalog: {
        ...account().catalog,
        topUp: { priceKrw: 11_000, credits: 8_000 },
      },
    })

    expect(createCreditAccountViewModel(legacy).topUp.expiryLabel).toBeNull()
  })

  it('enables top-up only when both server switches allow it', () => {
    const eligible = createCreditAccountViewModel(account({
      planName: 'pro',
      membershipState: 'PRO',
      purchaseEnabled: true,
      topUpEligibility: { eligible: true, reason: 'ELIGIBLE' },
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_MONTHLY', status: 'ACTIVE', termMonths: 1,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2026-08-14T12:00:00',
        currentPeriod: null, cancellationScheduled: false,
        cancellationRequestedAt: null, cancellationEffectiveAt: null,
      },
    }))

    expect(eligible.topUpEnabled).toBe(true)
    expect(eligible.topUpAction).toBeNull()
  })

  it('keeps top-up disabled when the purchase feature flag is off', () => {
    const accountWithFeatureOff = account({
      planName: 'pro',
      membershipState: 'PRO',
      purchaseEnabled: false,
      topUpEligibility: { eligible: true, reason: 'ELIGIBLE' },
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_MONTHLY', status: 'ACTIVE', termMonths: 1,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2026-08-14T12:00:00',
        currentPeriod: null, cancellationScheduled: false,
        cancellationRequestedAt: null, cancellationEffectiveAt: null,
      },
    })

    expect(createCreditAccountViewModel(accountWithFeatureOff).topUpEnabled).toBe(false)
  })

  it('maps only available bucket balances and expiry without timezone conversion', () => {
    const viewModel = createCreditAccountViewModel(account({
      balance: 9_500,
      nearestExpiry: '2026-10-14T00:30:00',
      bucketTotals: {
        beta: { available: 1_500, reserved: 500, refundHeld: 0 },
        proPlan: { available: 6_000, reserved: 1_000, refundHeld: 0 },
        topUp: { available: 1_000, reserved: 0, refundHeld: 0 },
      },
    }))

    expect(viewModel.balanceBreakdown).toEqual({
      beta: '1,500',
      proPlan: '6,000',
      topUp: '1,000',
    })
    expect(viewModel.balanceBreakdown.beta).not.toBe('2,000')
    expect(viewModel.balanceBreakdown.proPlan).not.toBe('7,000')
    expect(viewModel.nearestExpiryLabel).toBe('2026.10.14')
  })

  it('does not expose unsupported top-up actions', () => {
    const viewModel = createCreditAccountViewModel(account())

    expect(viewModel.topUpAction).toBeNull()
  })

  it('uses recovery-pending membership as the only plan and top-up gate', () => {
    const viewModel = createCreditAccountViewModel(account({
      planName: 'pro',
      membershipState: 'RECOVERY_PENDING',
      purchaseEnabled: true,
      topUpEligibility: { eligible: true, reason: 'ELIGIBLE' },
    }))

    expect(viewModel.accountState).toBe('PRO_RESTRICTED')
    expect(viewModel.subscriptionDescription).toBe('구독 상태를 확인하고 있어요.')
    expect(viewModel.topUpEnabled).toBe(false)
    expect(viewModel.subscriptionAction).toBeNull()
  })
})
