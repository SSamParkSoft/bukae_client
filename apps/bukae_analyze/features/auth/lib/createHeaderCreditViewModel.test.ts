import { describe, expect, it } from 'vitest'
import { createHeaderCreditViewModel } from './createHeaderCreditViewModel'

describe('createHeaderCreditViewModel', () => {
  it('formats only the remaining credit balance', () => {
    expect(createHeaderCreditViewModel({ balance: 3_000, planName: 'beta', membershipState: 'BETA' }, false)).toEqual({
      planLabel: 'beta',
      creditsLabel: '3,000',
    })
  })

  it('provides stable loading and empty states', () => {
    expect(createHeaderCreditViewModel(null, true)).toEqual({
      planLabel: 'beta',
      creditsLabel: '불러오는 중',
    })
    expect(createHeaderCreditViewModel(null, false)).toEqual({
      planLabel: 'beta',
      creditsLabel: '-',
    })
  })
})
