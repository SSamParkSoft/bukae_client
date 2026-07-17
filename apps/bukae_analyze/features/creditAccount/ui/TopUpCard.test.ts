// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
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
})
