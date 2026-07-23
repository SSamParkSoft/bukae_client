// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import { createElement, StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { confirmBillingAuthorization, confirmBillingPayment, getBillingCheckoutSession } = vi.hoisted(() => ({
  confirmBillingAuthorization: vi.fn(),
  confirmBillingPayment: vi.fn(),
  getBillingCheckoutSession: vi.fn(),
}))

vi.mock('@/lib/services/billing', () => ({
  confirmBillingAuthorization,
  confirmBillingPayment,
  getBillingCheckoutSession,
}))

import { TossCheckoutCallbackPage } from './TossCheckoutCallbackPage'

const sessionId = '11111111-1111-4111-8111-111111111111'

function wrapper(queryClient: QueryClient) {
  return function TestQueryProvider({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('TossCheckoutCallbackPage', () => {
  beforeEach(() => {
    confirmBillingAuthorization.mockReset()
    confirmBillingPayment.mockReset()
    getBillingCheckoutSession.mockReset()
  })

  afterEach(() => cleanup())

  it('uses callback checkoutSessionId for confirm and status correlation', async () => {
    confirmBillingAuthorization.mockResolvedValue({
      checkoutSessionId: sessionId,
      status: 'PAID',
      paymentTransactionId: null,
      subscriptionId: null,
    })
    getBillingCheckoutSession.mockResolvedValue({
      checkoutSessionId: sessionId,
      status: 'PAID',
      paymentTransactionId: null,
      subscriptionId: null,
    })
    const queryClient = new QueryClient()

    const view = render(
      createElement(TossCheckoutCallbackPage, {
        mode: 'success',
        params: {
          checkoutSessionId: sessionId,
          authKey: 'auth-key',
          customerKey: 'customer-key',
        },
      }),
      { wrapper: wrapper(queryClient) },
    )

    await waitFor(() => expect(view.getByRole('heading', { name: '결제가 완료됐어요' })).toBeTruthy())
    expect(confirmBillingAuthorization).toHaveBeenCalledWith({
      kind: 'BILLING_AUTH',
      checkoutSessionId: sessionId,
      authKey: 'auth-key',
      customerKey: 'customer-key',
    })
    expect(getBillingCheckoutSession).toHaveBeenCalledWith(sessionId)
    expect(queryClient.getQueryCache().findAll({ queryKey: ['credit-summary'] })).toHaveLength(0)
  })

  it('shows safe failure copy without provider message', () => {
    const queryClient = new QueryClient()
    const view = render(
      createElement(TossCheckoutCallbackPage, {
        mode: 'fail',
        params: { code: 'PAY_PROCESS_ABORTED', message: 'secret provider response' },
      }),
      { wrapper: wrapper(queryClient) },
    )

    expect(view.getByText('결제가 완료되지 않았어요. 결제창을 다시 열어주세요.')).toBeTruthy()
    expect(view.queryByText('secret provider response')).toBeNull()
  })

  it('keeps one callback request alive across StrictMode effect replay', async () => {
    confirmBillingPayment.mockResolvedValue({ checkoutSessionId: sessionId, status: 'PAID' })
    getBillingCheckoutSession.mockResolvedValue({ checkoutSessionId: sessionId, status: 'PAID' })
    const queryClient = new QueryClient()
    const strictWrapper = (props: { children: ReactNode }) => createElement(
      StrictMode,
      null,
      createElement(QueryClientProvider, { client: queryClient }, props.children),
    )

    const view = render(
      createElement(TossCheckoutCallbackPage, {
        mode: 'success',
        params: {
          checkoutSessionId: sessionId,
          paymentKey: 'payment-key',
          orderId: 'order-id',
          amount: '10000',
        },
      }),
      { wrapper: strictWrapper },
    )

    await waitFor(() => expect(view.getByRole('heading', { name: '결제가 완료됐어요' })).toBeTruthy())
    expect(confirmBillingPayment).toHaveBeenCalledTimes(1)
    expect(getBillingCheckoutSession).toHaveBeenCalledTimes(1)
  })

  it('does not present non-terminal statuses as completed', async () => {
    confirmBillingAuthorization.mockResolvedValue({ checkoutSessionId: sessionId, status: 'AUTHENTICATED' })
    getBillingCheckoutSession.mockResolvedValue({ checkoutSessionId: sessionId, status: 'AUTHENTICATED' })
    const queryClient = new QueryClient()
    const view = render(
      createElement(TossCheckoutCallbackPage, {
        mode: 'success',
        params: {
          checkoutSessionId: sessionId,
          authKey: 'auth-key',
          customerKey: 'customer-key',
        },
      }),
      { wrapper: wrapper(queryClient) },
    )

    await waitFor(() => expect(view.getByRole('heading', { name: '결제를 확인하고 있어요' })).toBeTruthy())
    expect(view.queryByRole('heading', { name: '결제가 완료됐어요' })).toBeNull()
  })
})
