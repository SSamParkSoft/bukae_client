import { describe, expect, it } from 'vitest'
import { formatTossCheckoutError } from './formatTossCheckoutError'

describe('formatTossCheckoutError', () => {
  it('uses a friendly message for a Toss cancellation without exposing the code', () => {
    const error = {
      code: 'USER_CANCEL',
      message: '취소되었습니다.',
      checkoutSessionId: 'secret-session-id',
      customerKey: 'secret-customer-key',
      stack: 'secret-stack',
    }

    expect(formatTossCheckoutError(error)).toBe('결제를 취소했어요. 원하시면 다시 시도해 주세요.')
    expect(formatTossCheckoutError(error)).not.toContain('USER_CANCEL')
    expect(formatTossCheckoutError(error)).not.toContain('secret-session-id')
    expect(formatTossCheckoutError(error)).not.toContain('secret-customer-key')
    expect(formatTossCheckoutError(error)).not.toContain('secret-stack')
  })

  it('uses the original generic message for a normal Error', () => {
    expect(formatTossCheckoutError(new Error('결제창을 열 수 없어요.'))).toBe(
      '결제 처리에 실패했어요. 잠시 후 다시 시도해 주세요.',
    )
  })

  it('uses a safe fallback for unknown input', () => {
    expect(formatTossCheckoutError({ reason: 'unexpected' })).toBe(
      '결제 처리에 실패했어요. 잠시 후 다시 시도해 주세요.',
    )
    expect(formatTossCheckoutError(null)).toBe('결제 처리에 실패했어요. 잠시 후 다시 시도해 주세요.')
  })
})
