// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { SubscriptionCard } from './SubscriptionCard'

const betaProps = {
  state: 'BETA_OR_NO_CURRENT' as const,
  title: 'Beta',
  description: 'Pro 구독으로 매월 크레딧을 받을 수 있어요.',
  currentPeriodLabel: null,
  action: {
    enabled: true,
    label: 'Pro 구독하기',
    description: '',
  },
  topUpAction: {
    enabled: false,
    label: '크레딧 충전',
    description: 'Pro 구독 후 충전할 수 있어요.',
  },
  topUp: { priceLabel: '10,000원', creditLabel: '7,000 크레딧' },
}

const activeProps = {
  state: 'PRO_ACTIVE' as const,
  title: 'Pro 월간',
  description: '2026.08.14까지 Pro를 이용할 수 있어요.',
  currentPeriodLabel: '1회차 · 2026.07.14 ~ 2026.08.14',
  action: {
    enabled: false,
    label: 'Pro 구독 중',
    description: '구독 결제 연결을 준비하고 있어요.',
  },
  topUpAction: {
    enabled: false,
    label: '크레딧 충전',
    description: '결제 기능을 준비하고 있어요.',
  },
  topUp: { priceLabel: '10,000원', creditLabel: '7,000 크레딧' },
}

afterEach(() => cleanup())

describe('SubscriptionCard', () => {
  it('Beta 상태에서 Pro 구독하기를 pricing으로 연결한다', () => {
    render(createElement(SubscriptionCard, betaProps))

    const link = screen.getByRole('link', { name: 'Pro 구독하기' })
    expect(link.getAttribute('href')).toBe('/pricing')
    expect(link.className).not.toContain('cursor-not-allowed')
    expect(screen.getByRole('link', { name: '크레딧 충전하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.queryByText('결제 기능을 준비하고 있어요.')).toBeNull()
  })

  it('Pro 상태에서는 구독 CTA를 disabled로 유지한다', () => {
    render(createElement(SubscriptionCard, activeProps))

    expect(screen.queryByRole('link', { name: 'Pro 구독하기' })).toBeNull()
    expect((screen.getByRole('button', { name: 'Pro 구독 중' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: '크레딧 충전하기' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('추가 크레딧')).toBeTruthy()
    expect(screen.getByText('10,000원')).toBeTruthy()
  })
})
