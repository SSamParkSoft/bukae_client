import {
  BillingCheckoutSessionSchema,
  BillingCheckoutStatusResponseSchema,
  BillingTransactionDetailSchema,
  BillingTransactionPageSchema,
  SubscriptionPurchaseResponseSchema,
  type BillingTransactionPageDto,
} from '@/lib/types/api/billing'
import type {
  BillingCheckoutSession,
  BillingCheckoutStatusResult,
  BillingProductCode,
  BillingTransactionDetail,
  BillingTransactionPage,
  SubscriptionPurchaseResult,
} from '@/lib/types/domain/billing'
import {
  mapBillingTransactionDetail,
  mapBillingTransactionPage,
  mapBillingCheckoutSession,
  mapBillingCheckoutStatus,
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
  productCode: Exclude<BillingProductCode, 'TOP_UP_7000'>,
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
