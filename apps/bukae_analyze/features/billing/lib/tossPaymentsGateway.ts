import { loadTossPayments, type TossPaymentsSDK } from '@tosspayments/tosspayments-sdk'
import type { BillingCheckoutSession } from '@/lib/types/domain/billing'

export interface TossCustomer {
  name: string
  email: string | null
}

export interface TossPaymentsGatewayOptions {
  load?: (clientKey: string) => Promise<TossPaymentsSDK>
}

export interface TossPaymentsGateway {
  requestCheckout: (session: BillingCheckoutSession, customer: TossCustomer) => Promise<void>
}

export function createTossPaymentsGateway({
  load = loadTossPayments,
}: TossPaymentsGatewayOptions = {}): TossPaymentsGateway {
  return {
    async requestCheckout(session, customer) {
      if (!session.clientKey) {
        throw new Error('Toss client key is not configured')
      }

      const tossPayments = await load(session.clientKey)
      const payment = tossPayments.payment({ customerKey: session.customerKey })

      if (session.flow === 'BILLING_AUTH') {
        await payment.requestBillingAuth({
          method: 'CARD',
          successUrl: session.successUrl,
          failUrl: session.failUrl,
          customerName: customer.name,
          customerEmail: customer.email ?? undefined,
        })
        return
      }

      if (session.orderId === null) {
        throw new Error('Toss one-time payment order is missing')
      }

      await payment.requestPayment({
        method: 'CARD',
        amount: { currency: session.currency, value: session.amount },
        orderId: session.orderId,
        orderName: session.orderName,
        successUrl: session.successUrl,
        failUrl: session.failUrl,
        customerName: customer.name,
        customerEmail: customer.email ?? undefined,
      })
    },
  }
}
