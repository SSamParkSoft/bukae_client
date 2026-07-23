import { describe, expect, it, vi } from 'vitest'
import type { TossPaymentsSDK } from '@tosspayments/tosspayments-sdk'
import type { BillingCheckoutSession } from '@/lib/types/domain/billing'
import { createTossPaymentsGateway } from './tossPaymentsGateway'

const session = (flow: BillingCheckoutSession['flow']): BillingCheckoutSession => ({
  checkoutSessionId: '11111111-1111-4111-8111-111111111111',
  provider: 'TOSS_PAYMENTS',
  flow,
  clientKey: 'test_client_key_only',
  customerKey: 'bukae_test_customer_01',
  orderId: flow === 'ONE_TIME_PAYMENT' ? 'bukae_test_order_01' : null,
  orderName: flow === 'ONE_TIME_PAYMENT' ? 'Bukae 충전' : 'Bukae Pro 월간',
  amount: flow === 'ONE_TIME_PAYMENT' ? 10_000 : 13_800,
  currency: 'KRW',
  successUrl: 'https://sandbox.bukae.test/billing/toss/success',
  failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
  expiresAt: '2026-07-23T05:00:00Z',
})

function fakeSdk(): { sdk: TossPaymentsSDK; payment: { requestBillingAuth: ReturnType<typeof vi.fn>; requestPayment: ReturnType<typeof vi.fn> } } {
  const payment = {
    requestBillingAuth: vi.fn().mockResolvedValue(undefined),
    requestPayment: vi.fn().mockResolvedValue(undefined),
  }
  return {
    payment,
    sdk: { payment: vi.fn().mockReturnValue(payment) } as unknown as TossPaymentsSDK,
  }
}

describe('tossPaymentsGateway', () => {
  it('fails before loading SDK when the client key is missing', async () => {
    const loader = vi.fn()
    const checkoutSession = { ...session('BILLING_AUTH'), clientKey: '' }
    const gateway = createTossPaymentsGateway({ load: loader })

    await expect(gateway.requestCheckout(checkoutSession, {
      name: '테스트 사용자',
      email: 'test@example.com',
    })).rejects.toThrow('Toss client key')
    expect(loader).not.toHaveBeenCalled()
  })

  it('requests billing authorization with the fake test client key', async () => {
    const fake = fakeSdk()
    const gateway = createTossPaymentsGateway({
      load: vi.fn().mockResolvedValue(fake.sdk),
    })

    await gateway.requestCheckout(session('BILLING_AUTH'), {
      name: '테스트 사용자',
      email: 'test@example.com',
    })

    expect(fake.sdk.payment).toHaveBeenCalledWith({ customerKey: 'bukae_test_customer_01' })
    expect(fake.payment.requestBillingAuth).toHaveBeenCalledWith({
      method: 'CARD',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      customerName: '테스트 사용자',
      customerEmail: 'test@example.com',
    })
  })

  it('requests one-time payment with the backend amount and order', async () => {
    const fake = fakeSdk()
    const gateway = createTossPaymentsGateway({
      load: vi.fn().mockResolvedValue(fake.sdk),
    })

    await gateway.requestCheckout(session('ONE_TIME_PAYMENT'), {
      name: '테스트 사용자',
      email: 'test@example.com',
    })

    expect(fake.payment.requestPayment).toHaveBeenCalledWith({
      method: 'CARD',
      amount: { currency: 'KRW', value: 10_000 },
      orderId: 'bukae_test_order_01',
      orderName: 'Bukae 충전',
      successUrl: 'https://sandbox.bukae.test/billing/toss/success',
      failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
      customerName: '테스트 사용자',
      customerEmail: 'test@example.com',
    })
  })
})
