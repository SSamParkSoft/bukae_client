import type { SubscriptionPurchaseResponseDto } from '@/lib/types/api/billing'
import type { SubscriptionPurchaseResult } from '@/lib/types/domain/billing'

export function mapSubscriptionPurchase(
  dto: SubscriptionPurchaseResponseDto,
): SubscriptionPurchaseResult {
  return { ...dto }
}
