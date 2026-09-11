import type {
  BillingCheckoutSessionDto,
  BillingCheckoutStatusResponseDto,
  BillingTransactionDetailDto,
  BillingTransactionPageDto,
  BillingTransactionSummaryDto,
  BillingPaymentMethodDeleteResponseDto,
  BillingRefundDto,
  BillingRefundQuoteDto,
  BillingSubscriptionDto,
  SubscriptionPurchaseResponseDto,
} from '@/lib/types/api/billing'
import type {
  BillingCheckoutSession,
  BillingCheckoutStatusResult,
  BillingTransactionDetail,
  BillingTransactionPage,
  BillingTransactionSummary,
  BillingPaymentMethodDeletionResult,
  BillingRefund,
  BillingRefundQuote,
  BillingSubscription,
  SubscriptionPurchaseResult,
} from '@/lib/types/domain/billing'
import type { BillingProductCode } from '@/lib/types/domain/billing'

const PRODUCT_LABELS: Record<BillingProductCode, string> = {
  PRO_MONTHLY: 'Pro 월간',
  PRO_SIX_MONTH: 'Pro 6개월',
  TOP_UP_7000: '크레딧 충전',
  SERVICE_PASS_7000: '서비스 이용권 23회',
}

export function mapSubscriptionPurchase(
  dto: SubscriptionPurchaseResponseDto,
): SubscriptionPurchaseResult {
  return { ...dto }
}

export function mapBillingRefund(dto: BillingRefundDto): BillingRefund {
  return { ...dto }
}

export function mapBillingRefundQuote(dto: BillingRefundQuoteDto): BillingRefundQuote {
  return { ...dto }
}

export function mapBillingSubscription(dto: BillingSubscriptionDto): BillingSubscription {
  return {
    ...dto,
    paymentMethod: dto.paymentMethod ? { ...dto.paymentMethod } : null,
    refund: mapBillingRefund(dto.refund),
  }
}

export function mapBillingPaymentMethodDeletion(
  dto: BillingPaymentMethodDeleteResponseDto,
): BillingPaymentMethodDeletionResult {
  return { ...dto }
}

export function mapBillingCheckoutSession(
  dto: BillingCheckoutSessionDto,
): BillingCheckoutSession {
  return { ...dto }
}

export function mapBillingCheckoutStatus(
  dto: BillingCheckoutStatusResponseDto,
): BillingCheckoutStatusResult {
  return { ...dto }
}

function mapBillingTransactionSummary(
  dto: BillingTransactionSummaryDto,
): BillingTransactionSummary {
  return {
    ...dto,
    productLabel: PRODUCT_LABELS[dto.productCode],
  }
}

export function mapBillingTransactionPage(
  dto: BillingTransactionPageDto,
): BillingTransactionPage {
  return {
    ...dto,
    items: dto.items.map(mapBillingTransactionSummary),
  }
}

export function mapBillingTransactionDetail(
  dto: BillingTransactionDetailDto,
): BillingTransactionDetail {
  return {
    ...mapBillingTransactionSummary(dto),
    displayReference: dto.displayReference,
    statusChangedAt: dto.statusChangedAt,
    serviceStartAt: dto.serviceStartAt,
    serviceEndAt: dto.serviceEndAt,
    refundedAmountKrw: dto.refundedAmountKrw,
    remainingAmountKrw: dto.remainingAmountKrw,
    refundStatus: dto.refundStatus,
    receiptUrl: dto.receiptUrl,
  }
}
