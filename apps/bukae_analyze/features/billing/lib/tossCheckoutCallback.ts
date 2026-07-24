import { z } from 'zod'

const CheckoutSessionIdSchema = z.string().uuid()

export type TossCheckoutCallback =
  | {
      kind: 'BILLING_AUTH'
      checkoutSessionId: string
      authKey: string
      customerKey: string
    }
  | {
      kind: 'ONE_TIME_PAYMENT'
      checkoutSessionId: string
      paymentKey: string
      orderId: string
      amount: number
    }

export function parseTossCheckoutCallback(
  params: Record<string, string | undefined>,
): TossCheckoutCallback | null {
  const checkoutSessionId = CheckoutSessionIdSchema.safeParse(params.checkoutSessionId)
  if (!checkoutSessionId.success) {
    return null
  }

  if (params.authKey && params.customerKey) {
    return {
      kind: 'BILLING_AUTH',
      checkoutSessionId: checkoutSessionId.data,
      authKey: params.authKey,
      customerKey: params.customerKey,
    }
  }

  const amount = Number(params.amount)
  if (params.paymentKey && params.orderId && Number.isSafeInteger(amount) && amount > 0) {
    return {
      kind: 'ONE_TIME_PAYMENT',
      checkoutSessionId: checkoutSessionId.data,
      paymentKey: params.paymentKey,
      orderId: params.orderId,
      amount,
    }
  }

  return null
}

export function safeTossFailureMessage(code: string | undefined, _message: string | undefined): string {
  if (code === 'PAY_PROCESS_CANCELED') {
    return '결제를 취소했어요. 원하시면 다시 시도해 주세요.'
  }

  return '결제가 완료되지 않았어요. 결제창을 다시 열어주세요.'
}
