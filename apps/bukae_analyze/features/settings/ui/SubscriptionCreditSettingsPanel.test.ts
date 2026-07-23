// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

const { useCreditAccount } = vi.hoisted(() => ({ useCreditAccount: vi.fn() }))
vi.mock('@/features/creditAccount/hooks/state/useCreditAccount', () => ({ useCreditAccount }))

import { SubscriptionCreditSettingsPanel } from './SubscriptionCreditSettingsPanel'

function viewModel(overrides: Partial<CreditAccountViewModel> = {}): CreditAccountViewModel {
  return {
    accountState: 'PRO_ACTIVE',
    planLabel: 'pro',
    purchaseEnabled: false,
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
    topUp: { priceLabel: '10,000원', creditLabel: '7,000 크레딧' },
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

afterEach(() => cleanup())

describe('SubscriptionCreditSettingsPanel', () => {
  it('renders active subscription and spendable credit buckets without mutation actions', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByText('Pro 월간')).toBeTruthy()
    expect(screen.getByText('이용 중')).toBeTruthy()
    expect(screen.getByText('Beta 크레딧')).toBeTruthy()
    expect(screen.getByText('Pro 크레딧')).toBeTruthy()
    expect(screen.getByText('충전 크레딧')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /해지|철회|충전/ })).toBeNull()
  })

  it('does not duplicate the pricing CTA inside settings', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'BETA_OR_NO_CURRENT',
      subscriptionTitle: 'Beta',
      subscriptionAction: { href: '/pricing', label: 'Pro 구독하기' },
    })))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.queryByRole('link', { name: 'Pro 구독하기' })).toBeNull()
    expect(screen.queryByRole('button', { name: /충전/ })).toBeNull()
  })

  it('keeps the eyebrow and title visible while only card bodies are loading', () => {
    useCreditAccount.mockReturnValue(queryState(null, { isPending: true }))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByRole('heading', { name: '구독 및 크레딧' })).toBeTruthy()
    const loadingBody = screen.getByLabelText('구독 및 크레딧을 불러오는 중')
    expect(loadingBody.getAttribute('aria-busy')).toBe('true')
    expect(loadingBody.children).toHaveLength(2)
  })

  it('keeps query errors local and offers retry', () => {
    const refetch = vi.fn()
    useCreditAccount.mockReturnValue(queryState(null, { isError: true, refetch }))
    render(createElement(SubscriptionCreditSettingsPanel))

    expect(screen.getByText('구독 및 크레딧 정보를 불러오지 못했습니다.')).toBeTruthy()
    screen.getByRole('button', { name: '다시 시도' }).click()
    expect(refetch).toHaveBeenCalledOnce()
  })
})
