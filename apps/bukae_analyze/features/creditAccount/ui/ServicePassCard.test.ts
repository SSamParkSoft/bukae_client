// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ServicePassCard } from './ServicePassCard'

afterEach(() => cleanup())

const baseProps = {
  priceLabel: '9,900원',
  expiryLabel: '결제일 기준 1개월 후 소멸 · 이월되지 않아요. 다음 달 같은 날짜가 없으면 말일 기준.',
}

describe('ServicePassCard', () => {
  it('shows the count based price and expiry', () => {
    render(createElement(ServicePassCard, baseProps))

    expect(screen.getByText('9,900원 · 23회 이용')).toBeTruthy()
    expect(screen.getByText(baseProps.expiryLabel)).toBeTruthy()
    expect(screen.getByText('결제 준비 중')).toBeTruthy()
  })

  it('keeps expiry optional for a legacy catalog payload', () => {
    render(createElement(ServicePassCard, {
      ...baseProps,
      expiryLabel: null,
    }))

    expect(screen.queryByText(/결제일 기준/)).toBeNull()
  })

  it('preserves eligibility and pending CTA behavior', () => {
    const onPurchase = vi.fn()
    render(createElement(ServicePassCard, { ...baseProps, enabled: true, onPurchase }))

    const button = screen.getByRole('button', { name: '이용권 구매' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    expect(onPurchase).toHaveBeenCalledTimes(1)

    cleanup()
    render(createElement(ServicePassCard, { ...baseProps, enabled: true, isPending: true, onPurchase }))
    expect((screen.getByRole('button', { name: '결제 처리 중' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
