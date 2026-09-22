// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ useUserPlan: vi.fn(), useTossCheckout: vi.fn() }))
vi.mock('@/features/plan/hooks/useUserPlan', () => ({ useUserPlan: mocks.useUserPlan }))
vi.mock('@/features/billing/hooks/useTossCheckout', () => ({ useTossCheckout: mocks.useTossCheckout }))

import { PricingPage } from './PricingPage'

const plan = {
  planName: 'beta', membershipState: 'BETA', purchaseEnabled: true, currentSubscription: null,
  catalog: {
    policyVersion: 'unlimited-v1', beta: { analysisLimit: 2 },
    proMonthly: { productCode: 'PRO_MONTHLY', priceKrw: 15_900, termMonths: 1 },
    proSixMonth: { productCode: 'PRO_SIX_MONTH', priceKrw: 59_400, termMonths: 6 },
  },
  betaTrial: { limit: 2, successful: 0, inFlight: 0, available: 2 },
  entitlements: { referenceAnalysis: true, proFeatures: false },
} as const

afterEach(cleanup)

describe('PricingPage', () => {
  it('preserves the approved unlimited copy and monthly price', () => {
    mocks.useUserPlan.mockReturnValue({ data: plan, isPending: false, isError: false, refetch: vi.fn() })
    mocks.useTossCheckout.mockReturnValue({ mutate: vi.fn(), isPending: false, isError: false })
    render(createElement(PricingPage))
    expect(screen.getByText('분석부터 기획까지, 제한 없이')).toBeTruthy()
    expect(screen.getByText('영상 분석 기능 2회 체험 가능')).toBeTruthy()
    expect(screen.getByText('15,900원 / 월')).toBeTruthy()
    expect(screen.getByText('AI와 이어나갈 수 있는 기획 프롬포트 제공')).toBeTruthy()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('submits the catalog monthly product', () => {
    const mutate = vi.fn()
    mocks.useUserPlan.mockReturnValue({ data: plan, isPending: false, isError: false, refetch: vi.fn() })
    mocks.useTossCheckout.mockReturnValue({ mutate, isPending: false, isError: false })
    render(createElement(PricingPage))
    fireEvent.click(screen.getByRole('button', { name: 'Pro 시작하기' }))
    expect(mutate).toHaveBeenCalledWith('PRO_MONTHLY')
  })

  it('lets an admin open checkout while membership recovery is pending', () => {
    const mutate = vi.fn()
    mocks.useUserPlan.mockReturnValue({
      data: {
        ...plan,
        membershipState: 'RECOVERY_PENDING',
        entitlements: { referenceAnalysis: true, proFeatures: true, adminAccess: true },
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    mocks.useTossCheckout.mockReturnValue({ mutate, isPending: false, isError: false })
    render(createElement(PricingPage))

    fireEvent.click(screen.getByRole('button', { name: '결제창 열기' }))

    expect(mutate).toHaveBeenCalledWith('PRO_MONTHLY')
    expect(screen.queryByRole('button', { name: '확인 중' })).toBeNull()
  })

  it('keeps checkout disabled for an ordinary recovery account', () => {
    const mutate = vi.fn()
    mocks.useUserPlan.mockReturnValue({
      data: { ...plan, membershipState: 'RECOVERY_PENDING' },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    })
    mocks.useTossCheckout.mockReturnValue({ mutate, isPending: false, isError: false })
    render(createElement(PricingPage))

    const action = screen.getByRole('button', { name: '확인 중' })
    expect(action.hasAttribute('disabled')).toBe(true)
    fireEvent.click(action)
    expect(mutate).not.toHaveBeenCalled()
  })
})
