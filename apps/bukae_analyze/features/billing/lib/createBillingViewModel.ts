import type {
  BillingRefundStatus,
  BillingTransactionDetail,
  BillingTransactionSummary,
  PaymentTransactionStatus,
} from '@/lib/types/domain/billing'

const PAYMENT_STATUS_LABELS: Record<PaymentTransactionStatus, string> = {
  CREATED: '결제 대기',
  PAID: '결제 완료',
  FAILED: '결제 실패',
  REFUND_PENDING: '환불 처리 중',
  REFUNDED: '환불 완료',
  REVIEW_REQUIRED: '검토 필요',
}

const REFUND_STATUS_LABELS: Record<BillingRefundStatus, string> = {
  NONE: '환불 없음',
  PROCESSING: '환불 처리 중',
  COMPLETED: '환불 완료',
  REVIEW_REQUIRED: '환불 검토 필요',
}

const dateTimeFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function formatKrw(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`
}

function formatDateTime(value: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return dateTimeFormatter.format(date)
}

function formatServicePeriod(startAt: string | null, endAt: string | null): string {
  if (!startAt && !endAt) return '-'
  return `${formatDateTime(startAt)} ~ ${formatDateTime(endAt)}`
}

export interface BillingSummaryViewModel {
  paymentTransactionId: string
  productLabel: string
  amountLabel: string
  statusLabel: string
  paidAtLabel: string
  createdAtLabel: string
  testLabel: string | null
  accessibleName: string
}

export interface BillingDetailViewModel extends BillingSummaryViewModel {
  displayReference: string
  statusChangedAtLabel: string
  servicePeriodLabel: string
  refundedAmountLabel: string
  remainingAmountLabel: string
  refundStatusLabel: string | null
  canOpenReceipt: boolean
  receiptNotice: string | null
  receiptUrl: string | null
}

export function createBillingSummaryViewModel(
  transaction: BillingTransactionSummary,
): BillingSummaryViewModel {
  const testLabel = transaction.testPayment ? '테스트 결제내역' : null
  const amountLabel = formatKrw(transaction.amountKrw)
  const paidAtLabel = formatDateTime(transaction.paidAt)
  const createdAtLabel = formatDateTime(transaction.createdAt)

  return {
    paymentTransactionId: transaction.paymentTransactionId,
    productLabel: transaction.productLabel,
    amountLabel,
    statusLabel: PAYMENT_STATUS_LABELS[transaction.status],
    paidAtLabel,
    createdAtLabel,
    testLabel,
    accessibleName: `${transaction.productLabel} ${paidAtLabel !== '-' ? paidAtLabel : createdAtLabel} ${amountLabel} ${PAYMENT_STATUS_LABELS[transaction.status]}`,
  }
}

export function createBillingDetailViewModel(
  transaction: BillingTransactionDetail,
): BillingDetailViewModel {
  const summary = createBillingSummaryViewModel(transaction)
  const canOpenReceipt = !transaction.testPayment
    && transaction.receiptUrl !== null
    && transaction.receiptUrl.startsWith('https://')
  const receiptNotice = transaction.testPayment
    ? '법적 영수증이 아닙니다'
    : transaction.receiptUrl === null
      ? '제공 가능한 영수증이 없습니다'
      : null

  return {
    ...summary,
    displayReference: transaction.displayReference,
    statusChangedAtLabel: formatDateTime(transaction.statusChangedAt),
    servicePeriodLabel: formatServicePeriod(transaction.serviceStartAt, transaction.serviceEndAt),
    refundedAmountLabel: formatKrw(transaction.refundedAmountKrw),
    remainingAmountLabel: formatKrw(transaction.remainingAmountKrw),
    refundStatusLabel: transaction.refundStatus === 'NONE'
      ? null
      : REFUND_STATUS_LABELS[transaction.refundStatus],
    canOpenReceipt,
    receiptNotice,
    receiptUrl: transaction.receiptUrl,
  }
}
