import { z } from 'zod'

const CheckoutSessionIdSchema = z.string().uuid()

export interface TossCheckoutCallback {
  kind: 'BILLING_AUTH'
  checkoutSessionId: string
  authKey: string
  customerKey: string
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

  return null
}

export function safeTossFailureMessage(code: string | undefined, _message: string | undefined): string {
  if (code === 'PAY_PROCESS_CANCELED') {
    return '결제를 취소했어요. 원하시면 다시 시도해 주세요.'
  }

  return '결제가 완료되지 않았어요. 결제창을 다시 열어주세요.'
}
