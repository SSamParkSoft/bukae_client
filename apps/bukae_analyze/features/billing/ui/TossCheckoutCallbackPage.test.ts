// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, waitFor } from '@testing-library/react'
import { createElement, StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { confirmBillingAuthorization, getBillingCheckoutSession } = vi.hoisted(() => ({
  confirmBillingAuthorization: vi.fn(),
  getBillingCheckoutSession: vi.fn(),
}))

vi.mock('@/lib/services/billing', () => ({
  confirmBillingAuthorization,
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
    expect(queryClient.getQueryCache().findAll({ queryKey: ['user-plan'] })).toHaveLength(0)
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

    expect(view.getByRole('heading', { name: '결제 상태를 확인하지 못했어요' })).toBeTruthy()
    expect(view.queryByText('secret provider response')).toBeNull()
  })

  it('keeps one callback request alive across StrictMode effect replay', async () => {
    confirmBillingAuthorization.mockResolvedValue({ checkoutSessionId: sessionId, status: 'PAID' })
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
          authKey: 'auth-key',
          customerKey: 'customer-key',
        },
      }),
      { wrapper: strictWrapper },
    )

    await waitFor(() => expect(view.getByRole('heading', { name: '결제가 완료됐어요' })).toBeTruthy())
    expect(confirmBillingAuthorization).toHaveBeenCalledTimes(1)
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

    await waitFor(() => expect(view.getByRole('heading', { name: '결제 상태를 확인하고 있어요' })).toBeTruthy())
    expect(view.queryByRole('heading', { name: '결제가 완료됐어요' })).toBeNull()
  })
  it('keeps communication failure uncertain and removes purchase action', async () => {
    confirmBillingAuthorization.mockRejectedValue(new Error('network'))
    const view = render(createElement(TossCheckoutCallbackPage, {
      mode: 'success', params: { checkoutSessionId: sessionId, authKey: 'auth', customerKey: 'customer' },
    }), { wrapper: wrapper(new QueryClient()) })
    await waitFor(() => expect(view.getByRole('heading', { name: '결제 상태를 확인하지 못했어요' })).toBeTruthy())
    expect(view.queryByRole('link', { name: '요금제로' })).toBeNull()
    expect(view.getByText('홈으로 돌아가 설정의 결제내역에서 상태를 확인해 주세요.')).toBeTruthy()
  })

  it('distinguishes cancellation from authoritative payment failure', () => {
    const view = render(createElement(TossCheckoutCallbackPage, {
      mode: 'fail', params: { code: 'PAY_PROCESS_CANCELED', message: 'unsafe' },
    }), { wrapper: wrapper(new QueryClient()) })
    expect(view.getByRole('heading', { name: '결제를 취소했어요' })).toBeTruthy()
    expect(view.getByRole('link', { name: '요금제로' })).toBeTruthy()
    expect(view.queryByText('unsafe')).toBeNull()
  })

})
