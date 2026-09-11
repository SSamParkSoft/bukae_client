import {
  BillingCheckoutSessionSchema,
  BillingCheckoutStatusResponseSchema,
  BillingPaymentMethodDeleteResponseSchema,
  BillingRefundQuoteSchema,
  BillingSubscriptionSchema,
  BillingTransactionDetailSchema,
  BillingTransactionPageSchema,
  SubscriptionPurchaseResponseSchema,
  type BillingTransactionPageDto,
} from '@/lib/types/api/billing'
import type {
  BillingCheckoutSession,
  BillingCheckoutStatusResult,
  BillingPaymentMethodDeletionResult,
  BillingProductCode,
  BillingRefundQuote,
  BillingSubscription,
  BillingTransactionDetail,
  BillingTransactionPage,
  SubscriptionPurchaseResult,
} from '@/lib/types/domain/billing'
import {
  mapBillingTransactionDetail,
  mapBillingTransactionPage,
  mapBillingCheckoutSession,
  mapBillingCheckoutStatus,
  mapBillingPaymentMethodDeletion,
  mapBillingRefundQuote,
  mapBillingSubscription,
  mapSubscriptionPurchase,
} from '@/lib/services/mappers/billingMapper'
import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `purchase-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export interface BillingAuthorizationConfirmInput {
  checkoutSessionId: string
  authKey: string
  customerKey: string
}

export interface BillingPaymentConfirmInput {
  checkoutSessionId: string
  paymentKey: string
  orderId: string
  amount: number
}

export async function createBillingCheckoutSession(
  productCode: BillingProductCode,
): Promise<BillingCheckoutSession> {
  const res = await apiFetch(API_ENDPOINTS.billing.checkoutSessions, {
    method: 'POST',
    headers: { 'Idempotency-Key': createIdempotencyKey() },
    body: JSON.stringify({ productCode }),
  })
  await throwServiceResponseError(res, '결제 준비 실패')
  return mapBillingCheckoutSession(BillingCheckoutSessionSchema.parse(await res.json()))
}

export async function confirmBillingAuthorization(
  input: BillingAuthorizationConfirmInput,
): Promise<BillingCheckoutStatusResult> {
  const res = await apiFetch(API_ENDPOINTS.billing.billingAuthorizationConfirm, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  await throwServiceResponseError(res, '자동결제 인증 확인 실패')
  return mapBillingCheckoutStatus(BillingCheckoutStatusResponseSchema.parse(await res.json()))
}

export async function confirmBillingPayment(
  input: BillingPaymentConfirmInput,
): Promise<BillingCheckoutStatusResult> {
  const res = await apiFetch(API_ENDPOINTS.billing.paymentConfirm, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  await throwServiceResponseError(res, '결제 승인 확인 실패')
  return mapBillingCheckoutStatus(BillingCheckoutStatusResponseSchema.parse(await res.json()))
}

export async function getBillingCheckoutSession(
  checkoutSessionId: string,
): Promise<BillingCheckoutStatusResult> {
  const res = await apiFetch(API_ENDPOINTS.billing.checkoutSession(checkoutSessionId))
  await throwServiceResponseError(res, '결제 상태 조회 실패')
  return mapBillingCheckoutStatus(BillingCheckoutStatusResponseSchema.parse(await res.json()))
}

export async function purchaseSubscription(
  productCode: Exclude<BillingProductCode, 'TOP_UP_7000' | 'SERVICE_PASS_7000'>,
): Promise<SubscriptionPurchaseResult> {
  const res = await apiFetch(API_ENDPOINTS.billing.subscriptionPurchase, {
    method: 'POST',
    headers: { 'Idempotency-Key': createIdempotencyKey() },
    body: JSON.stringify({ productCode }),
  })
  await throwServiceResponseError(res, 'Pro 구독 결제 실패')
  return mapSubscriptionPurchase(SubscriptionPurchaseResponseSchema.parse(await res.json()))
}

export interface BillingTransactionRequest {
  page?: number
  size?: number
}

export async function getBillingTransactions({
  page = 0,
  size = 20,
}: BillingTransactionRequest = {}): Promise<BillingTransactionPage> {
  const params = new URLSearchParams({
    page: String(Math.max(0, page)),
    size: String(Math.max(1, size)),
  })
  const res = await apiFetch(`${API_ENDPOINTS.billing.transactions}?${params.toString()}`)
  await throwServiceResponseError(res, '결제내역 조회 실패')
  const dto = BillingTransactionPageSchema.parse(await res.json()) as BillingTransactionPageDto
  return mapBillingTransactionPage(dto)
}

export async function getBillingTransaction(
  paymentTransactionId: string,
): Promise<BillingTransactionDetail> {
  const res = await apiFetch(API_ENDPOINTS.billing.transaction(paymentTransactionId))
  await throwServiceResponseError(res, '결제 상세 조회 실패')
  return mapBillingTransactionDetail(BillingTransactionDetailSchema.parse(await res.json()))
}

export async function getBillingSubscription(): Promise<BillingSubscription | null> {
  const res = await apiFetch(API_ENDPOINTS.billing.subscription)
  if (res.status === 204) return null
  await throwServiceResponseError(res, '구독 상태 조회 실패')
  return mapBillingSubscription(BillingSubscriptionSchema.parse(await res.json()))
}

async function postSubscriptionManagement(
  endpoint: string,
  label: string,
  body?: Record<string, number>,
): Promise<BillingSubscription> {
  const res = await apiFetch(endpoint, body
    ? { method: 'POST', body: JSON.stringify(body) }
    : { method: 'POST' })
  await throwServiceResponseError(res, label)
  return mapBillingSubscription(BillingSubscriptionSchema.parse(await res.json()))
}

export function cancelBillingSubscription(subscriptionId: string): Promise<BillingSubscription> {
  return postSubscriptionManagement(
    API_ENDPOINTS.billing.cancelSubscription(subscriptionId),
    '구독 해지 예약 실패',
  )
}

export function resumeBillingSubscription(subscriptionId: string): Promise<BillingSubscription> {
  return postSubscriptionManagement(
    API_ENDPOINTS.billing.resumeSubscription(subscriptionId),
    '구독 해지 철회 실패',
  )
}

export function requestBillingRefund(
  subscriptionId: string,
  expectedAmountKrw: number,
): Promise<BillingSubscription> {
  return postSubscriptionManagement(
    API_ENDPOINTS.billing.refundSubscription(subscriptionId),
    '환불 요청 실패',
    { expectedAmountKrw },
  )
}

export async function getBillingRefundStatus(subscriptionId: string): Promise<BillingSubscription> {
  const res = await apiFetch(API_ENDPOINTS.billing.refundSubscription(subscriptionId))
  await throwServiceResponseError(res, '환불 상태 조회 실패')
  return mapBillingSubscription(BillingSubscriptionSchema.parse(await res.json()))
}

export async function getBillingRefundQuote(subscriptionId: string): Promise<BillingRefundQuote> {
  const res = await apiFetch(API_ENDPOINTS.billing.refundQuote(subscriptionId))
  await throwServiceResponseError(res, '환불 가능 금액 조회 실패')
  return mapBillingRefundQuote(BillingRefundQuoteSchema.parse(await res.json()))
}

export async function getBillingTransactionRefundQuote(
  paymentTransactionId: string,
): Promise<BillingRefundQuote> {
  const res = await apiFetch(API_ENDPOINTS.billing.transactionRefundQuote(paymentTransactionId))
  await throwServiceResponseError(res, '환불 가능 금액 조회 실패')
  return mapBillingRefundQuote(BillingRefundQuoteSchema.parse(await res.json()))
}

export async function requestBillingTransactionRefund(
  paymentTransactionId: string,
  expectedAmountKrw: number,
): Promise<BillingTransactionDetail> {
  const res = await apiFetch(API_ENDPOINTS.billing.transactionRefund(paymentTransactionId), {
    method: 'POST',
    body: JSON.stringify({ expectedAmountKrw }),
  })
  await throwServiceResponseError(res, '환불 요청 실패')
  return mapBillingTransactionDetail(BillingTransactionDetailSchema.parse(await res.json()))
}

export async function removeBillingPaymentMethod(
  paymentMethodId: string,
): Promise<BillingPaymentMethodDeletionResult> {
  const res = await apiFetch(API_ENDPOINTS.billing.paymentMethod(paymentMethodId), {
    method: 'DELETE',
  })
  await throwServiceResponseError(res, '결제수단 삭제 실패')
  return mapBillingPaymentMethodDeletion(BillingPaymentMethodDeleteResponseSchema.parse(await res.json()))
}
