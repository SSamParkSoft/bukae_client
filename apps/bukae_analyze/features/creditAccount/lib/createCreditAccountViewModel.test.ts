import { describe, expect, it } from 'vitest'
import type { CreditAccount } from '@/lib/types/domain'
import { createCreditAccountViewModel } from './createCreditAccountViewModel'

function account(overrides: Partial<CreditAccount> = {}): CreditAccount {
  return {
    balance: 3_000,
    planName: 'beta',
    purchaseEnabled: false,
    topUpEligibility: { eligible: false, reason: 'PURCHASE_DISABLED' },
    currentSubscription: null,
    catalog: {
      policyVersion: 'v1',
      beta: { initialCredits: 3_000 },
      proMonthly: {
        productCode: 'PRO_MONTHLY', priceKrw: 15_000, monthlyCredits: 8_000,
        termMonths: 1, periodCount: 1, refundPerPeriodKrw: 0, creditValidity: 'P3M',
      },
      proSixMonth: {
        productCode: 'PRO_SIX_MONTH', priceKrw: 45_000, monthlyCredits: 8_000,
        termMonths: 6, periodCount: 6, refundPerPeriodKrw: 7_500, creditValidity: 'P3M',
      },
      topUp: { priceKrw: 11_000, credits: 8_000 },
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
  it('models a beta or no-current account with a generic Pro CTA', () => {
    const viewModel = createCreditAccountViewModel(account())

    expect(viewModel.accountState).toBe('BETA_OR_NO_CURRENT')
    expect(viewModel.planLabel).toBe('beta')
    expect(viewModel.subscriptionAction.label).toBe('Pro 구독하기')
    expect(viewModel.subscriptionAction.enabled).toBe(false)
    expect(viewModel.topUpAction.enabled).toBe(false)
  })

  it('models active and cancel-scheduled Pro independently', () => {
    const active = createCreditAccountViewModel(account({
      planName: 'pro',
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_MONTHLY', status: 'ACTIVE', termMonths: 1,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2026-08-14T12:00:00',
        currentPeriod: null, cancellationScheduled: false,
        cancellationRequestedAt: null, cancellationEffectiveAt: null,
      },
    }))
    const scheduled = createCreditAccountViewModel(account({
      planName: 'pro',
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_SIX_MONTH', status: 'CANCEL_SCHEDULED', termMonths: 6,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2027-01-14T12:00:00',
        currentPeriod: null, cancellationScheduled: true,
        cancellationRequestedAt: '2026-07-20T12:00:00',
        cancellationEffectiveAt: '2027-01-14T12:00:00',
      },
    }))

    expect(active.accountState).toBe('PRO_ACTIVE')
    expect(scheduled.accountState).toBe('PRO_CANCEL_SCHEDULED')
    expect(scheduled.subscriptionDescription).toContain('2027.01.14')
  })

  it('uses only server catalog values for product labels', () => {
    const viewModel = createCreditAccountViewModel(account())

    expect(viewModel.products.monthly.priceLabel).toBe('15,000원')
    expect(viewModel.products.monthly.creditLabel).toBe('매월 8,000 크레딧')
    expect(viewModel.products.sixMonth.priceLabel).toBe('45,000원 일시 결제')
    expect(viewModel.products.sixMonth.monthlyEquivalentLabel).toBe('월 환산 7,500원')
    expect(viewModel.topUp.priceLabel).toBe('11,000원')
    expect(viewModel.topUp.creditLabel).toBe('8,000 크레딧')
  })

  it('enables top-up only when both server switches allow it', () => {
    const eligible = createCreditAccountViewModel(account({
      planName: 'pro',
      purchaseEnabled: true,
      topUpEligibility: { eligible: true, reason: 'ELIGIBLE' },
      currentSubscription: {
        subscriptionId: 'sub', productCode: 'PRO_MONTHLY', status: 'ACTIVE', termMonths: 1,
        serviceStartAt: '2026-07-14T12:00:00', serviceEndAt: '2026-08-14T12:00:00',
        currentPeriod: null, cancellationScheduled: false,
        cancellationRequestedAt: null, cancellationEffectiveAt: null,
      },
    }))

    expect(eligible.topUpAction).toEqual({
      enabled: true,
      label: '크레딧 충전하기',
      description: 'Pro 구독 중에만 추가 크레딧을 구매할 수 있어요.',
    })
  })
})

