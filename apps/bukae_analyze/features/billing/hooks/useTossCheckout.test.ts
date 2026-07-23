// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/store/useAuthStore'

const { createBillingCheckoutSession, createTossPaymentsGateway, requestCheckout } = vi.hoisted(() => ({
  createBillingCheckoutSession: vi.fn(),
  createTossPaymentsGateway: vi.fn(),
  requestCheckout: vi.fn(),
}))

vi.mock('@/lib/services/billing', () => ({ createBillingCheckoutSession }))
vi.mock('../lib/tossPaymentsGateway', () => ({
  createTossPaymentsGateway,
}))

import { useTossCheckout } from './useTossCheckout'

const session = {
  checkoutSessionId: '11111111-1111-4111-8111-111111111111',
  provider: 'TOSS_PAYMENTS' as const,
  flow: 'ONE_TIME_PAYMENT' as const,
  clientKey: 'test_client_key_only',
  customerKey: 'customer-key',
  orderId: 'order-id',
  orderName: 'Bukae 충전',
  amount: 10_000,
  currency: 'KRW' as const,
  successUrl: 'https://sandbox.bukae.test/billing/toss/success',
  failUrl: 'https://sandbox.bukae.test/billing/toss/fail',
  expiresAt: '2026-07-23T05:00:00Z',
}

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useTossCheckout', () => {
  beforeEach(() => {
    createBillingCheckoutSession.mockReset()
    requestCheckout.mockReset().mockResolvedValue(undefined)
    createTossPaymentsGateway.mockReset().mockReturnValue({ requestCheckout })
    useAuthStore.getState().setUser({
      id: '99999999-9999-4999-8999-999999999990',
      email: 'buyer@test.com',
      name: '테스트 사용자',
      profileImageUrl: null,
    })
  })

  it('creates a backend session and sends its client key-backed session to Toss', async () => {
    createBillingCheckoutSession.mockResolvedValue(session)
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const hook = renderHook(() => useTossCheckout(), { wrapper: wrapper(queryClient) })

    act(() => hook.result.current.mutate('TOP_UP_7000'))
    await waitFor(() => expect(hook.result.current.isSuccess).toBe(true))

    expect(createBillingCheckoutSession).toHaveBeenCalledWith('TOP_UP_7000')
    expect(requestCheckout).toHaveBeenCalledWith(session, {
      name: '테스트 사용자',
      email: 'buyer@test.com',
    })
  })
})
