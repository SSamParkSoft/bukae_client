import { describe, expect, it } from 'vitest'
import { parseTossCheckoutCallback, safeTossFailureMessage } from './tossCheckoutCallback'

describe('tossCheckoutCallback', () => {
  it('parses billing authorization success values', () => {
    expect(parseTossCheckoutCallback({
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      authKey: 'test_auth_key',
      customerKey: 'bukae_test_customer_01',
    })).toEqual({
      kind: 'BILLING_AUTH',
      checkoutSessionId: '11111111-1111-4111-8111-111111111111',
      authKey: 'test_auth_key',
      customerKey: 'bukae_test_customer_01',
    })
  })

  it('never exposes Toss failure message text', () => {
    expect(safeTossFailureMessage('PAY_PROCESS_ABORTED', 'provider secret text')).toBe(
      '결제가 완료되지 않았어요. 결제창을 다시 열어주세요.',
    )
    expect(safeTossFailureMessage('PAY_PROCESS_CANCELED', 'cancel detail')).toBe(
      '결제를 취소했어요. 원하시면 다시 시도해 주세요.',
    )
  })
})
