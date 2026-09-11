// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

const { useCreditAccount, useTossCheckout } = vi.hoisted(() => ({
  useCreditAccount: vi.fn(),
  useTossCheckout: vi.fn(),
}))
vi.mock('@/features/creditAccount/hooks/state/useCreditAccount', () => ({ useCreditAccount }))
vi.mock('@/features/billing/hooks/useTossCheckout', () => ({ useTossCheckout }))

import { PricingPage } from './PricingPage'

function viewModel(overrides: Partial<CreditAccountViewModel> = {}): CreditAccountViewModel {
  const membershipState = overrides.membershipState
    ?? (overrides.accountState === 'PRO_RESTRICTED'
      ? 'RECOVERY_PENDING'
      : overrides.accountState === 'PRO_ACTIVE' || overrides.accountState === 'PRO_CANCEL_SCHEDULED'
        ? 'PRO'
        : 'BETA')
  return {
    accountState: 'BETA_OR_NO_CURRENT',
    planLabel: 'beta',
    membershipState,
    purchaseEnabled: true,
    betaInitialCreditsLabel: '1,000',
    balanceLabel: '3,000',
    balanceBreakdown: { beta: '3,000', proPlan: '0', topUp: '0' },
    nearestExpiryLabel: null,
    subscriptionTitle: 'Beta',
    subscriptionDescription: 'Pro 구독으로 매월 크레딧을 받을 수 있어요.',
    currentPeriodLabel: null,
    subscriptionAction: { href: '/pricing', label: 'Pro 구독하기' },
    topUpAction: null,
    topUpEnabled: false,
    topUpAvailabilityLabel: 'Pro 전용',
    products: {
      monthly: {
        productCode: 'PRO_MONTHLY',
        priceLabel: '15,900원',
        creditLabel: '매월 7,000 크레딧',
        termLabel: '1개월',
        monthlyEquivalentLabel: null,
        discountLabel: null,
        creditValidityLabel: '매 회차 종료 시 소멸 · 이월 없음',
      },
      sixMonth: {
        productCode: 'PRO_SIX_MONTH',
        priceLabel: '59,400원 일시 결제',
        creditLabel: '매월 7,000 크레딧',
        termLabel: '6개월',
        monthlyEquivalentLabel: '월 환산 9,900원',
        discountLabel: '월간 대비 38% 할인',
        creditValidityLabel: '매 회차 종료 시 소멸 · 이월 없음',
      },
    },
    topUp: {
      priceLabel: '9,900원',
      creditLabel: '7,000 크레딧',
      expiryLabel: '결제일 기준 1개월 후 소멸 · 이월되지 않아요. 다음 달 같은 날짜가 없으면 말일 기준.',
    },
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

function purchaseMutation(overrides: Record<string, unknown> = {}) {
  return { mutate: vi.fn(), isPending: false, isError: false, ...overrides }
}

describe('PricingPage', () => {
  it('Beta와 Pro 카드에 반년 가격을 기본 표시하고 월간 가격으로 전환한다', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useTossCheckout.mockReturnValue(purchaseMutation())
    render(createElement(PricingPage))

    expect(screen.getByText('Beta')).toBeTruthy()
    expect(screen.getByText('Pro')).toBeTruthy()
    expect(screen.getByRole('link', { name: '돌아가기' }).getAttribute('href')).toBe('/')
    expect(screen.queryByText(/현재 결제 기능을 준비하고 있어요/)).toBeNull()
    expect(screen.queryByText('현재 플랜: Beta')).toBeNull()
    expect(screen.getByText('0원 / 월')).toBeTruthy()
    expect(screen.getByText('기본 1,000 크레딧 제공')).toBeTruthy()
    expect(screen.getByText('계정당 1회 지급')).toBeTruthy()
    expect(screen.getByText('크레딧 소진 전까지 핵심 기능 이용')).toBeTruthy()
    expect(screen.getByText('매월 7,000 크레딧 지급')).toBeTruthy()
    expect(screen.queryByText('매 회차 종료 시 소멸 · 이월 없음')).toBeNull()
    expect(screen.queryByText('남은 크레딧 최대 3개월 이월')).toBeNull()
    expect(screen.getByText('구독 중 추가 크레딧 충전 가능')).toBeTruthy()
    expect(screen.getByText('신규 기능 및 AI 모델 얼리 액세스')).toBeTruthy()
    expect(screen.getByText('분석 결과 2배 장기 보관')).toBeTruthy()
    expect(screen.queryByText('작업 우선 처리')).toBeNull()
    expect(screen.getByText('Pro 전용')).toBeTruthy()
    expect(screen.getByText('9,900원 · 23회 이용')).toBeTruthy()
    expect(screen.getByText('결제일 기준 1개월 후 소멸 · 이월되지 않아요. 다음 달 같은 날짜가 없으면 말일 기준.')).toBeTruthy()
    expect((screen.getByRole('button', { name: '이용 중' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('9,900원 / 월')).toBeTruthy()
    expect(screen.getByText('6개월 59,400원')).toBeTruthy()
    const sixMonthNotice = screen.getByText('월간 결제보다 6개월 동안 36,000원 아낄 수 있어요').closest('p')
    expect(sixMonthNotice).toBeTruthy()
    expect(sixMonthNotice?.querySelector('svg')).toBeTruthy()
    expect(screen.queryByText('6개월 결제로 바꾸면 6개월마다 36,000원 절약돼요. 기능은 두 플랜 모두 동일해요')).toBeNull()
    expect(screen.queryByText('지급 후 3개월')).toBeNull()
    expect(screen.queryByText('1개월 단위 결제')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: /매월/ }))

    expect(screen.getByText('15,900원 / 월')).toBeTruthy()
    expect(screen.getByText('6개월 결제로 바꾸면 6개월마다 36,000원 절약돼요. 기능은 두 플랜 모두 동일해요')).toBeTruthy()
    expect(screen.queryByText('월간 결제보다 6개월 동안 36,000원 아낄 수 있어요')).toBeNull()
    const monthlyNotice = screen.getByText('6개월 결제로 바꾸면 6개월마다 36,000원 절약돼요. 기능은 두 플랜 모두 동일해요')
    expect(monthlyNotice.tagName).toBe('P')
    expect(monthlyNotice.querySelector('svg')).toBeNull()
  })

  it('uses the catalog-derived Beta grant amount', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({ betaInitialCreditsLabel: '1,234' })))
    useTossCheckout.mockReturnValue(purchaseMutation())
    render(createElement(PricingPage))

    expect(screen.getByText('기본 1,234 크레딧 제공')).toBeTruthy()
    expect(screen.queryByText('기본 1,000 크레딧 제공')).toBeNull()
  })

  it('전역 결제가 꺼지면 Pro 구독과 서비스 이용권 CTA가 disabled이고 mutation을 호출하지 않는다', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({ purchaseEnabled: false })))
    useTossCheckout.mockReturnValue(purchaseMutation())
    render(createElement(PricingPage))

    const purchaseButton = screen.getByRole('button', { name: '결제 준비 중' }) as HTMLButtonElement
    expect(purchaseButton.disabled).toBe(true)
    expect(screen.getAllByText('결제 준비 중')).toHaveLength(2)
    expect(screen.getByText('Pro 전용')).toBeTruthy()
  })

  it('결제 취소는 코드 없이 친화적인 안내를 표시한다', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useTossCheckout.mockReturnValue(purchaseMutation({
      isError: true,
      error: {
        code: 'USER_CANCEL',
        message: '취소되었습니다.',
        checkoutSessionId: 'secret-session-id',
      },
    }))
    render(createElement(PricingPage))

    expect(screen.getByRole('alert').textContent).toBe('결제를 취소했어요. 원하시면 다시 시도해 주세요.')
    expect(screen.queryByText('USER_CANCEL')).toBeNull()
    expect(screen.queryByText('secret-session-id')).toBeNull()
  })

  it('활성 Pro 계정은 Pro 카드를 이용 중으로 표시하고 충전 안내를 반복하지 않는다', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_ACTIVE',
      planLabel: 'pro',
      subscriptionTitle: 'Pro 월간',
      topUpAction: null,
      topUpAvailabilityLabel: '충전 준비 중',
    })))
    useTossCheckout.mockReturnValue(purchaseMutation())
    render(createElement(PricingPage))

    expect((screen.getByRole('button', { name: '이용 중' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Beta 플랜' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByText('Pro 구독 후 충전할 수 있어요.')).toBeNull()
    expect(screen.getByText('충전 준비 중')).toBeTruthy()
  })

  it('restricted Pro account keeps the purchase action read-only', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_RESTRICTED',
      planLabel: 'pro',
      topUpAvailabilityLabel: '충전 준비 중',
    })))
    useTossCheckout.mockReturnValue(purchaseMutation())
    render(createElement(PricingPage))

    expect((screen.getByRole('button', { name: '확인 중' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Beta 플랜' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('계정 조회 오류에는 기존 계정 화면과 같은 다시 시도 상태를 표시한다', () => {
    const refetch = vi.fn()
    useCreditAccount.mockReturnValue(queryState(null, { isError: true, refetch }))
    useTossCheckout.mockReturnValue(purchaseMutation())
    render(createElement(PricingPage))

    expect(screen.getByText('요금제 정보를 불러오지 못했습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('활성화된 Pro CTA는 선택한 결제 기간의 상품 코드로 구매 mutation을 호출한다', () => {
    const mutation = purchaseMutation()
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useTossCheckout.mockReturnValue(mutation)
    render(createElement(PricingPage))

    fireEvent.click(screen.getByRole('button', { name: 'Pro 구독하기' }))

    expect(mutation.mutate).toHaveBeenCalledWith('PRO_SIX_MONTH')
  })

  it('monthly selection sends the monthly product code', () => {
    const mutation = purchaseMutation()
    useCreditAccount.mockReturnValue(queryState(viewModel()))
    useTossCheckout.mockReturnValue(mutation)
    render(createElement(PricingPage))

    fireEvent.click(screen.getByRole('radio', { name: /매월/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Pro 구독하기' }))

    expect(mutation.mutate).toHaveBeenCalledWith('PRO_MONTHLY')
  })

  it('active Pro can start a top-up using the one-time product code', () => {
    const mutation = purchaseMutation()
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_ACTIVE',
      planLabel: 'pro',
      topUpEnabled: true,
      topUpAvailabilityLabel: '충전 준비 중',
    })))
    useTossCheckout.mockReturnValue(mutation)
    render(createElement(PricingPage))

    fireEvent.click(screen.getByRole('button', { name: '크레딧 충전하기' }))

    expect(mutation.mutate).toHaveBeenCalledWith('TOP_UP_7000')
  })

  it('active Pro can start the service pass using its separate product code', () => {
    const mutation = purchaseMutation()
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_ACTIVE',
      planLabel: 'pro',
      topUpEnabled: true,
    })))
    useTossCheckout.mockReturnValue(mutation)
    render(createElement(PricingPage))

    fireEvent.click(screen.getByRole('button', { name: '이용권 구매' }))

    expect(mutation.mutate).toHaveBeenCalledWith('SERVICE_PASS_7000')
  })

  it('Beta can purchase the service pass while its original top-up remains Pro-only', () => {
    const mutation = purchaseMutation()
    useCreditAccount.mockReturnValue(queryState(viewModel({ purchaseEnabled: true })))
    useTossCheckout.mockReturnValue(mutation)
    render(createElement(PricingPage))

    expect(screen.getByText('Pro 전용')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '이용권 구매' }))

    expect(mutation.mutate).toHaveBeenCalledWith('SERVICE_PASS_7000')
  })

  it('recovery-pending accounts can purchase the service pass when checkout is enabled', () => {
    const mutation = purchaseMutation()
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_RESTRICTED',
      membershipState: 'RECOVERY_PENDING',
      planLabel: 'pro',
      purchaseEnabled: true,
    })))
    useTossCheckout.mockReturnValue(mutation)
    render(createElement(PricingPage))

    fireEvent.click(screen.getByRole('button', { name: '이용권 구매' }))

    expect(mutation.mutate).toHaveBeenCalledWith('SERVICE_PASS_7000')
  })

  it('disables both checkout actions while a checkout is pending', () => {
    useCreditAccount.mockReturnValue(queryState(viewModel({
      accountState: 'PRO_ACTIVE',
      planLabel: 'pro',
      topUpEnabled: true,
    })))
    useTossCheckout.mockReturnValue(purchaseMutation({ isPending: true }))
    render(createElement(PricingPage))

    const pendingButtons = screen.getAllByRole('button', { name: '결제 처리 중' })
    expect(pendingButtons).toHaveLength(2)
    expect(pendingButtons.every((button) => (button as HTMLButtonElement).disabled)).toBe(true)
    expect((screen.getByRole('button', { name: '이용 중' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
