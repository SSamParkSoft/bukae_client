// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

const { useCreditAccount } = vi.hoisted(() => ({ useCreditAccount: vi.fn() }))
vi.mock('@/features/creditAccount/hooks/state/useCreditAccount', () => ({ useCreditAccount }))

import { CreditAccountSection } from './CreditAccountSection'

function viewModel(overrides: Partial<CreditAccountViewModel> = {}): CreditAccountViewModel {
  return {
    accountState: 'BETA_OR_NO_CURRENT',
    planLabel: 'beta',
    balanceLabel: '3,000',
    balanceBreakdown: { beta: '3,000', proPlan: '0', topUp: '0' },
    nearestExpiryLabel: null,
    subscriptionTitle: 'Beta',
    subscriptionDescription: 'Pro 구독으로 매월 크레딧을 받을 수 있어요.',
    currentPeriodLabel: null,
    subscriptionAction: {
      enabled: false, label: 'Pro 구독하기', description: '결제 기능을 준비하고 있어요.',
    },
    topUpAction: {
      enabled: false, label: '크레딧 충전',
      description: 'Pro 구독 후 충전할 수 있어요. 현재 결제 기능을 준비하고 있어요.',
    },
    products: {
      monthly: {
        productCode: 'PRO_MONTHLY', priceLabel: '13,800원', creditLabel: '매월 7,000 크레딧',
        termLabel: '1개월', monthlyEquivalentLabel: null, discountLabel: null,
        creditValidityLabel: '지급 후 3개월',
      },
      sixMonth: {
        productCode: 'PRO_SIX_MONTH', priceLabel: '41,400원 일시 결제', creditLabel: '매월 7,000 크레딧',
        termLabel: '6개월', monthlyEquivalentLabel: '월 환산 6,900원', discountLabel: '월간 대비 50% 할인',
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

describe('CreditAccountSection', () => {
  it('renders beta balance, server catalog, and disabled purchase controls', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    render(createElement(CreditAccountSection))

    expect(screen.getAllByText('3,000')).toHaveLength(2)
    expect(screen.getByText('Beta 크레딧')).toBeTruthy()
    expect(screen.getByText('41,400원 일시 결제')).toBeTruthy()
    expect(screen.getByText('월간 대비 50% 할인')).toBeTruthy()
    expect(screen.getByText(/Pro 구독 후/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pro 구독하기' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: '크레딧 충전' }).hasAttribute('disabled')).toBe(true)
  })

  it('renders active Pro current period and service end', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_ACTIVE',
      planLabel: 'pro',
      subscriptionTitle: 'Pro 월간',
      subscriptionDescription: '2026.08.14까지 Pro를 이용할 수 있어요.',
      currentPeriodLabel: '1회차 · 2026.07.14 ~ 2026.08.14',
    })))
    render(createElement(CreditAccountSection))

    expect(screen.getAllByText('Pro 월간')).toHaveLength(2)
    expect(screen.getByText('1회차 · 2026.07.14 ~ 2026.08.14')).toBeTruthy()
    expect(screen.getByText('2026.08.14까지 Pro를 이용할 수 있어요.')).toBeTruthy()
  })

  it('clearly keeps Pro access and top-up entitlement until cancellation end', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_CANCEL_SCHEDULED',
      planLabel: 'pro',
      subscriptionTitle: 'Pro 6개월',
      subscriptionDescription: '2027.01.14까지 Pro 이용과 크레딧 충전 자격이 유지돼요. 이후 구독이 종료돼요.',
    })))
    render(createElement(CreditAccountSection))

    expect(screen.getByText(/2027\.01\.14까지 Pro 이용과 크레딧 충전 자격/)).toBeTruthy()
  })

  it('retries an isolated account error without removing sibling history', () => {
    const refetch = vi.fn()
    useCreditAccount.mockReturnValue(queryState(null, { isError: true, refetch }))
    render(createElement('main', null,
      createElement(CreditAccountSection),
      createElement('div', null, '프로젝트 히스토리 유지')
    ))

    expect(screen.getByText('프로젝트 히스토리 유지')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
