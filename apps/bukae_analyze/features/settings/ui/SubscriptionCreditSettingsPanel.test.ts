// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

const {
  useCreditAccount,
  useBillingSubscription,
  useBillingSubscriptionMutations,
  useBillingRefundQuote,
} = vi.hoisted(() => ({
  useCreditAccount: vi.fn(),
  useBillingSubscription: vi.fn(),
  useBillingSubscriptionMutations: vi.fn(),
  useBillingRefundQuote: vi.fn(),
}))
vi.mock('@/features/creditAccount/hooks/state/useCreditAccount', () => ({ useCreditAccount }))
vi.mock('@/features/billing/hooks/useBillingSubscription', () => ({ useBillingSubscription }))
vi.mock('@/features/billing/hooks/useBillingSubscriptionMutations', () => ({ useBillingSubscriptionMutations }))
vi.mock('@/features/billing/hooks/useBillingRefundQuote', () => ({ useBillingRefundQuote }))

import { SubscriptionCreditSettingsPanel } from './SubscriptionCreditSettingsPanel'

function viewModel(overrides: Partial<CreditAccountViewModel> = {}): CreditAccountViewModel {
  return {
    accountState: 'PRO_ACTIVE',
    planLabel: 'pro',
    membershipState: 'PRO',
    purchaseEnabled: false,
    betaInitialCreditsLabel: '3,000',
    balanceLabel: '9,500',
    balanceBreakdown: { beta: '1,500', proPlan: '6,000', topUp: '2,000' },
    nearestExpiryLabel: '2026.10.14',
    subscriptionTitle: 'Pro 월간',
    subscriptionDescription: '2026.08.14까지 Pro를 이용할 수 있어요.',
    currentPeriodLabel: '1회차 · 2026.07.14 ~ 2026.08.14',
    subscriptionAction: null,
    topUpAction: null,
    topUpEnabled: false,
    topUpAvailabilityLabel: '충전 준비 중',
    products: {
      monthly: {
        productCode: 'PRO_MONTHLY',
        priceLabel: '13,800원',
        creditLabel: '매월 7,000 크레딧',
        termLabel: '1개월',
        monthlyEquivalentLabel: null,
        discountLabel: null,
        creditValidityLabel: '지급 후 3개월',
      },
      sixMonth: {
        productCode: 'PRO_SIX_MONTH',
        priceLabel: '41,400원 일시 결제',
        creditLabel: '매월 7,000 크레딧',
        termLabel: '6개월',
        monthlyEquivalentLabel: '월 환산 6,900원',
        discountLabel: '월간 대비 50% 할인',
        creditValidityLabel: '지급 후 3개월',
      },
    },
    topUp: { priceLabel: '9,900원', creditLabel: '7,000 크레딧' },
    ...overrides,
  }
}

function queryState(vm: CreditAccountViewModel | null, overrides: Record<string, unknown> = {}) {
  return {
    viewModel: vm,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  }
}

function subscriptionState(data: unknown, overrides: Record<string, unknown> = {}) {
  return {
    data,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  }
}

function mutationState() {
  return {
    cancel: { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false },
    resume: { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false },
    refund: { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false },
    removePaymentMethod: { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false },
  }
}

const activeSubscription = {
  subscriptionId: '11111111-1111-4111-8111-111111111111',
  productCode: 'PRO_MONTHLY' as const,
  status: 'ACTIVE' as const,
  serviceEndAt: '2026-08-14T12:30:00',
  nextBillingAt: '2026-08-14T12:30:00',
  cancellationScheduled: false,
  cancellationRequestedAt: null,
  cancellationEffectiveAt: null,
  paymentMethod: {
    paymentMethodId: '22222222-2222-4222-8222-222222222222',
    provider: 'TOSS',
    status: 'ACTIVE',
    cardCompany: '테스트카드',
    cardNumberMasked: '**** 1234',
    reRegistrationRequired: false,
  },
  refund: { amountKrw: 0, status: 'NONE' as const, reviewReason: null },
  reRegistrationRequired: false,
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('SubscriptionCreditSettingsPanel', () => {
  beforeEach(() => {
    useBillingSubscriptionMutations.mockReturnValue(mutationState())
    useBillingRefundQuote.mockReturnValue({ data: undefined, isPending: false, refetch: vi.fn() })
  })

  it('renders active subscription, billing metadata, and cancellation action', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useBillingSubscription.mockReturnValue(subscriptionState(activeSubscription))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByText('Pro 월간')).toBeTruthy()
    expect(screen.getByText('이용 중')).toBeTruthy()
    expect(screen.getByText('Beta 크레딧')).toBeTruthy()
    expect(screen.getByText('Pro 크레딧')).toBeTruthy()
    expect(screen.getByText('충전 크레딧')).toBeTruthy()
    expect(screen.getByText('다음 결제일 2026.08.14')).toBeTruthy()
    expect(screen.getByText('결제수단 테스트카드 **** 1234')).toBeTruthy()
    expect(screen.getByRole('button', { name: '구독 해지 예약' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '환불 요청' })).toBeNull()
  })

  it('confirms refund before calling the irreversible mutation', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const mutations = mutationState()
    useBillingSubscriptionMutations.mockReturnValue(mutations)
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useBillingSubscription.mockReturnValue(subscriptionState({
      ...activeSubscription,
      productCode: 'PRO_SIX_MONTH' as const,
    }))
    useBillingRefundQuote.mockReturnValue({
      data: { eligible: true, amountKrw: 6_900, reason: null },
      isPending: false,
      refetch: vi.fn(),
    })
    render(createElement(SubscriptionCreditSettingsPanel))

    fireEvent.click(screen.getByRole('button', { name: '6,900원 환불 요청' }))
    expect(confirm).toHaveBeenCalledWith('6,900원 환불을 요청할까요? 환불 요청 후에는 되돌릴 수 없습니다.')
    expect(mutations.refund.mutateAsync).toHaveBeenCalledWith({
      subscriptionId: activeSubscription.subscriptionId,
      expectedAmountKrw: 6_900,
    })
  })

  it('refetches subscription and quote after backend revalidation rejects the refund', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const subscriptionRefetch = vi.fn()
    const quoteRefetch = vi.fn()
    const mutations = mutationState()
    mutations.refund.mutateAsync.mockRejectedValue(new Error('quote changed'))
    useBillingSubscriptionMutations.mockReturnValue(mutations)
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useBillingSubscription.mockReturnValue(subscriptionState({
      ...activeSubscription,
      productCode: 'PRO_SIX_MONTH' as const,
    }, { refetch: subscriptionRefetch }))
    useBillingRefundQuote.mockReturnValue({
      data: { eligible: true, amountKrw: 6_900, reason: null },
      isPending: false,
      refetch: quoteRefetch,
    })
    render(createElement(SubscriptionCreditSettingsPanel))

    fireEvent.click(screen.getByRole('button', { name: '6,900원 환불 요청' }))
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(subscriptionRefetch).toHaveBeenCalledOnce()
    expect(quoteRefetch).toHaveBeenCalledOnce()
  })

  it('keeps the Beta pricing CTA when the subscription endpoint returns 204', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'BETA_OR_NO_CURRENT',
      subscriptionTitle: 'Beta',
      subscriptionAction: { href: '/pricing', label: 'Pro 구독하기' },
    })))
    useBillingSubscription.mockReturnValue(subscriptionState(null))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByRole('link', { name: 'Pro 구독하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.queryByRole('button', { name: /충전/ })).toBeNull()
  })

  it('keeps the eyebrow and title visible while only card bodies are loading', () => {
    useCreditAccount.mockReturnValue(queryState(null, { isPending: true }))
    useBillingSubscription.mockReturnValue(subscriptionState(null, { isPending: true }))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByRole('heading', { name: '구독 및 크레딧' })).toBeTruthy()
    const loadingBody = screen.getByLabelText('구독 및 크레딧을 불러오는 중')
    expect(loadingBody.getAttribute('aria-busy')).toBe('true')
    expect(loadingBody.children).toHaveLength(2)
  })

  it('keeps query errors local and offers retry', () => {
    const refetch = vi.fn()
    useCreditAccount.mockReturnValue(queryState(null, { isError: true, refetch }))
    useBillingSubscription.mockReturnValue(subscriptionState(null, { isError: true }))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByText('구독 및 크레딧 정보를 불러오지 못했습니다.')).toBeTruthy()
    screen.getByRole('button', { name: '다시 시도' }).click()
    expect(refetch).toHaveBeenCalledOnce()
  })

  it('offers withdrawal of a scheduled cancellation and displays re-registration and refund status', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({ accountState: 'PRO_CANCEL_SCHEDULED' })))
    useBillingSubscription.mockReturnValue(subscriptionState({
      ...activeSubscription,
      productCode: 'PRO_SIX_MONTH' as const,
      status: 'CANCEL_SCHEDULED',
      cancellationScheduled: true,
      cancellationEffectiveAt: '2026-08-14T12:30:00',
      reRegistrationRequired: true,
      paymentMethod: { ...activeSubscription.paymentMethod, reRegistrationRequired: true },
      refund: {
        amountKrw: 6_900,
        status: 'REVIEW_REQUIRED' as const,
        reviewReason: 'UNRECOGNIZED_REVIEW_REASON',
      },
    }))
    useBillingRefundQuote.mockReturnValue({
      data: { eligible: false, amountKrw: 0, reason: 'RENEWAL_IN_PROGRESS' },
      isPending: false,
      refetch: vi.fn(),
    })
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByRole('button', { name: '해지 철회' })).toBeTruthy()
    expect(screen.getByText('결제수단 재등록 필요')).toBeTruthy()
    expect(screen.getByText(/환불 6,900원 · 환불 확인 필요/)).toBeTruthy()
    expect(screen.getByText('환불 상태를 확인하고 있습니다.')).toBeTruthy()
    expect(screen.queryByText('UNRECOGNIZED_REVIEW_REASON')).toBeNull()
    expect(screen.getByText('자동 갱신 처리 중에는 환불할 수 없습니다.')).toBeTruthy()
    expect(screen.queryByText('RENEWAL_IN_PROGRESS')).toBeNull()
  })

  it('uses a generic message for an unknown refund quote reason', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useBillingSubscription.mockReturnValue(subscriptionState({
      ...activeSubscription,
      productCode: 'PRO_SIX_MONTH' as const,
    }))
    useBillingRefundQuote.mockReturnValue({
      data: { eligible: false, amountKrw: 0, reason: 'NEW_BACKEND_REASON' },
      isPending: false,
      refetch: vi.fn(),
    })
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByText('현재 환불 가능 금액을 확인할 수 없습니다.')).toBeTruthy()
    expect(screen.queryByText('NEW_BACKEND_REASON')).toBeNull()
  })

  it('uses the management product and terminal status instead of a stale Beta account view', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'BETA_OR_NO_CURRENT',
      subscriptionTitle: 'Beta',
      subscriptionDescription: 'Pro 구독으로 매월 크레딧을 받을 수 있어요.',
    })))
    useBillingSubscription.mockReturnValue(subscriptionState({
      ...activeSubscription,
      productCode: 'PRO_SIX_MONTH' as const,
      status: 'ENDED' as const,
      serviceEndAt: '2026-07-14T12:30:00',
      nextBillingAt: null,
      paymentMethod: null,
      refund: { amountKrw: 6_900, status: 'COMPLETED' as const, reviewReason: null },
    }))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByText('Pro 6개월')).toBeTruthy()
    expect(screen.getByText('2026.07.14에 종료된 Pro 구독입니다.')).toBeTruthy()
    expect(screen.getByText(/환불 6,900원 · 환불 완료/)).toBeTruthy()
    expect(screen.getByText('종료됨')).toBeTruthy()
  })
})
