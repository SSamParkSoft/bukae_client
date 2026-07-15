import { SubscriptionPurchaseResponseSchema } from '@/lib/types/api/billing'
import type { ProductCode } from '@/lib/types/domain/credit'
import type { SubscriptionPurchaseResult } from '@/lib/types/domain/billing'
import { mapSubscriptionPurchase } from '@/lib/services/mappers/billingMapper'
import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `purchase-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export async function purchaseSubscription(
  productCode: ProductCode,
): Promise<SubscriptionPurchaseResult> {
  const res = await apiFetch(API_ENDPOINTS.billing.subscriptionPurchase, {
    method: 'POST',
    headers: { 'Idempotency-Key': createIdempotencyKey() },
    body: JSON.stringify({ productCode }),
  })
  await throwServiceResponseError(res, 'Pro 구독 결제 실패')
  return mapSubscriptionPurchase(SubscriptionPurchaseResponseSchema.parse(await res.json()))
}
