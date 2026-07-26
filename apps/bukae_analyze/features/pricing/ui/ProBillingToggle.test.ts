// @vitest-environment jsdom

import { createElement, useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ProBillingToggle, type BillingPeriod } from './ProBillingToggle'

function Harness() {
  const [value, setValue] = useState<BillingPeriod>('sixMonth')
  return createElement(ProBillingToggle, { value, onChange: setValue, sixMonthDiscountLabel: '38% 할인' })
}

afterEach(() => cleanup())

describe('ProBillingToggle', () => {
  it('반년 구독을 기본 선택하고 월간 선택으로 변경할 수 있다', () => {
    render(createElement(Harness))

    const sixMonth = screen.getByRole('radio', { name: /반년 구독.*38% 할인/ }) as HTMLInputElement
    const monthly = screen.getByRole('radio', { name: /매월/ }) as HTMLInputElement
    const discountBadge = screen.getByText('38% 할인')

    expect(sixMonth.checked).toBe(true)
    expect(monthly.checked).toBe(false)
    expect(sixMonth.parentElement?.className).toContain('bg-white/20')
    expect(sixMonth.parentElement?.className).toContain('font-semibold')
    expect(discountBadge.className).toContain('bg-highlight')

    fireEvent.click(monthly)

    expect(sixMonth.checked).toBe(false)
    expect(monthly.checked).toBe(true)
    expect(discountBadge.className).not.toContain('bg-highlight')
  })

  it('radiogroup과 radio semantics를 제공한다', () => {
    render(createElement(Harness))

    expect(screen.getByRole('radiogroup', { name: 'Pro 결제 기간' })).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(2)
  })

  it('방향키로 다음 결제 기간을 선택할 수 있다', () => {
    render(createElement(Harness))

    const sixMonth = screen.getByRole('radio', { name: /반년 구독/ }) as HTMLInputElement
    const monthly = screen.getByRole('radio', { name: /매월/ }) as HTMLInputElement
    fireEvent.keyDown(sixMonth, { key: 'ArrowRight' })

    expect(monthly.checked).toBe(true)
  })

  it('방향키로 선택된 결제 기간에 포커스를 이동하고 연속 입력을 지원한다', () => {
    render(createElement(Harness))

    const sixMonth = screen.getByRole('radio', { name: /반년 구독/ }) as HTMLInputElement
    const monthly = screen.getByRole('radio', { name: /매월/ }) as HTMLInputElement

    sixMonth.focus()
    fireEvent.keyDown(sixMonth, { key: 'ArrowRight' })

    expect(document.activeElement).toBe(monthly)
    expect(monthly.checked).toBe(true)

    fireEvent.keyDown(monthly, { key: 'ArrowLeft' })

    expect(document.activeElement).toBe(sixMonth)
    expect(sixMonth.checked).toBe(true)
  })
})
