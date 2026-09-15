import { describe, expect, it, vi } from 'vitest'
import type { TossPaymentsSDK } from '@tosspayments/tosspayments-sdk'
import type { BillingCheckoutSession } from '@/lib/types/domain/billing'
import { createTossPaymentsGateway } from './tossPaymentsGateway'

const session: BillingCheckoutSession = {
  checkoutSessionId: '11111111-1111-4111-8111-111111111111',
  provider: 'TOSS',
  flow: 'BILLING_AUTH',
  clientKey: 'test_client_key_only',
  customerKey: 'bukae_test_customer_01',
  orderId: null,
  orderName: 'Bukae Pro 월간',
  amount: 15_900,
  currency: 'KRW',
  successUrl: 'https://sandbox.bukae.test/billing/toss/success',
  failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
  expiresAt: '2026-09-15T05:00:00Z',
}

describe('tossPaymentsGateway', () => {
  it('requests billing authorization for the subscription checkout', async () => {
    const requestBillingAuth = vi.fn().mockResolvedValue(undefined)
    const payment = vi.fn().mockReturnValue({ requestBillingAuth })
    const sdk = { payment } as unknown as TossPaymentsSDK
    const gateway = createTossPaymentsGateway({ load: vi.fn().mockResolvedValue(sdk) })

    await gateway.requestCheckout(session, { name: '테스트 사용자', email: 'test@example.com' })

    expect(payment).toHaveBeenCalledWith({ customerKey: session.customerKey })
    expect(requestBillingAuth).toHaveBeenCalledWith({
      method: 'CARD',
      successUrl: session.successUrl,
      failUrl: session.failUrl,
      customerName: '테스트 사용자',
      customerEmail: 'test@example.com',
    })
  })
})
