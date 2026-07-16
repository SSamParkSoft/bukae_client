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
  action: { href: '/pricing', label: 'Pro 구독하기' },
  topUpAction: null,
}

const activeProps = {
  state: 'PRO_ACTIVE' as const,
  title: 'Pro 월간',
  description: '2026.08.14까지 Pro를 이용할 수 있어요.',
  currentPeriodLabel: '1회차 · 2026.07.14 ~ 2026.08.14',
  action: null,
  topUpAction: null,
}

afterEach(() => cleanup())

describe('SubscriptionCard', () => {
  it('Beta 상태에서 Pro 구독하기를 pricing으로 연결한다', () => {
    render(createElement(SubscriptionCard, betaProps))

    const link = screen.getByRole('link', { name: 'Pro 구독하기' })
    expect(link.getAttribute('href')).toBe('/pricing')
    expect(link.className).not.toContain('cursor-not-allowed')
    expect(screen.queryByRole('link', { name: /충전/ })).toBeNull()
  })

  it('Pro 상태에서는 unsupported mutation CTA를 노출하지 않는다', () => {
    render(createElement(SubscriptionCard, activeProps))

    expect(screen.queryByRole('link', { name: 'Pro 구독하기' })).toBeNull()
    expect(screen.queryByRole('button', { name: /해지|철회|충전/ })).toBeNull()
  })
})
