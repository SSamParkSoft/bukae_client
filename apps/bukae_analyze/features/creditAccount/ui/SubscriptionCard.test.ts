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
}

afterEach(() => cleanup())

describe('SubscriptionCard', () => {
  it('Beta 상태에서 Pro 구독하기를 pricing으로 연결한다', () => {
    render(createElement(SubscriptionCard, betaProps))

    const link = screen.getByRole('link', { name: 'Pro 구독하기' })
    expect(link.getAttribute('href')).toBe('/pricing')
    expect(link.className).not.toContain('cursor-not-allowed')
    expect(screen.queryByText('결제 기능을 준비하고 있어요.')).toBeNull()
  })

  it('Pro 상태에서는 구독 CTA를 disabled로 유지한다', () => {
    render(createElement(SubscriptionCard, activeProps))

    expect(screen.queryByRole('link', { name: 'Pro 구독하기' })).toBeNull()
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true)
  })
})
