// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TopUpCard } from './TopUpCard'

afterEach(() => cleanup())

describe('TopUpCard', () => {
  it.each([
    ['Pro 전용', 'Beta account'],
    ['충전 준비 중', 'Pro account'],
  ] as const)('shows the read-only %s state for %s', (availabilityLabel, _accountLabel) => {
    render(createElement(TopUpCard, {
      priceLabel: '10,000원',
      creditLabel: '7,000 크레딧',
      availabilityLabel,
    }))

    expect(screen.getByText('10,000원')).toBeTruthy()
    expect(screen.getByText('7,000 크레딧')).toBeTruthy()
    expect(screen.getByText(availabilityLabel)).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows an actionable top-up button only when eligibility is enabled', () => {
    const onPurchase = vi.fn()
    render(createElement(TopUpCard, {
      priceLabel: '10,000원',
      creditLabel: '7,000 크레딧',
      availabilityLabel: '충전 준비 중',
      enabled: true,
      onPurchase,
    }))

    const button = screen.getByRole('button', { name: '크레딧 충전하기' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    button.click()
    expect(onPurchase).toHaveBeenCalledTimes(1)
  })

  it('disables the top-up button while checkout is pending', () => {
    render(createElement(TopUpCard, {
      priceLabel: '10,000원',
      creditLabel: '7,000 크레딧',
      availabilityLabel: '충전 준비 중',
      enabled: true,
      isPending: true,
      onPurchase: vi.fn(),
    }))

    expect((screen.getByRole('button', { name: '결제 처리 중' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
