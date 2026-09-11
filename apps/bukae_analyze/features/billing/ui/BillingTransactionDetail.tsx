'use client'

import { useRef, useState } from 'react'
import { ArrowLeft, Clipboard } from 'lucide-react'
import { useBillingTransaction } from '@/features/billing/hooks/useBillingTransaction'
import {
  useBillingTransactionRefundMutation,
  useBillingTransactionRefundQuote,
} from '@/features/billing/hooks/useBillingTransactionRefund'
import { createBillingDetailViewModel } from '@/features/billing/lib/createBillingViewModel'
import type { BillingTransactionDetail as BillingTransactionDetailModel } from '@/lib/types/domain/billing'
import { useAuthStore } from '@/store/useAuthStore'

export interface BillingTransactionDetailProps {
  paymentTransactionId: string
  onBack: () => void
}

const REFUND_QUOTE_REASON_LABELS: Record<string, string> = {
  REFUND_PROVIDER_UNAVAILABLE: '현재 환불 서비스를 사용할 수 없습니다.',
  PAYMENT_NOT_REFUNDABLE: '이 결제는 환불 대상이 아닙니다.',
  CREDIT_ALREADY_USED: '지급된 크레딧 또는 이용권이 이미 사용되어 환불할 수 없습니다.',
  CREDIT_RESERVATION_IN_PROGRESS: '크레딧 사용 정리가 끝난 뒤 환불 가능 금액을 확인할 수 있습니다.',
  CREDIT_EXPIRED: '유효기간이 지나 환불할 수 없습니다.',
  REFUND_IN_PROGRESS: '이미 환불 처리가 진행 중입니다.',
  REFUND_ALREADY_COMPLETED: '이미 환불이 완료된 결제입니다.',
  REFUND_REVIEW_REQUIRED: '환불 확인이 필요한 결제입니다.',
}

function refundQuoteReasonLabel(reason: string | null): string {
  return reason
    ? REFUND_QUOTE_REASON_LABELS[reason] ?? '현재 환불 가능 금액을 확인할 수 없습니다.'
    : '현재 환불 가능 금액을 확인할 수 없습니다.'
}

function OneTimeRefundSection({ transaction }: { transaction: BillingTransactionDetailModel }) {
  const quoteQuery = useBillingTransactionRefundQuote(transaction)
  const refundMutation = useBillingTransactionRefundMutation()
  const requestGuard = useRef(false)
  const isProcessing = transaction.status === 'REFUND_PENDING' || transaction.refundStatus === 'PROCESSING'
  const isCompleted = transaction.status === 'REFUNDED' || transaction.refundStatus === 'COMPLETED'
  const needsReview = transaction.status === 'REVIEW_REQUIRED' || transaction.refundStatus === 'REVIEW_REQUIRED'
  const canRequest = transaction.status === 'PAID'
    && transaction.refundStatus === 'NONE'
    && quoteQuery.data?.eligible === true
    && quoteQuery.data.amountKrw > 0

  const requestRefund = () => {
    const quote = quoteQuery.data
    if (requestGuard.current || refundMutation.isPending || !canRequest || !quote) return
    if (!window.confirm(
      `${quote.amountKrw.toLocaleString('ko-KR')}원 전액을 환불하고 지급된 ${transaction.productCode === 'TOP_UP_7000' ? '7,000 크레딧' : '서비스 이용권 23회'}를 회수할까요?`,
    )) return
    requestGuard.current = true
    void refundMutation.mutateAsync({
      paymentTransactionId: transaction.paymentTransactionId,
      expectedAmountKrw: quote.amountKrw,
    }).catch(() => {}).finally(() => {
      requestGuard.current = false
    })
  }

  return (
    <section aria-labelledby="one-time-refund-title" className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <p className="font-13-md text-white/50">일회성 결제 환불</p>
      <h4 id="one-time-refund-title" className="mt-2 font-16-md text-white">미사용 구매 환불</h4>
      <p className="mt-2 font-13-rg leading-6 text-white/60">
        유효기간 내 사용하지 않은 구매건은 전액 환불할 수 있어요.
      </p>
      {isCompleted ? (
        <p role="status" className="mt-4 font-13-md text-white/80">환불이 완료되었습니다. 지급된 크레딧 또는 이용권이 회수되었습니다.</p>
      ) : needsReview ? (
        <p role="status" className="mt-4 font-13-md text-yellow-100">환불 결과를 확인하고 있습니다. 잠시 후 상세 상태를 다시 확인해주세요.</p>
      ) : isProcessing ? (
        <p role="status" className="mt-4 font-13-md text-white/80">환불 처리 중입니다. 처리 결과를 확인하는 동안 자동으로 상태를 갱신합니다.</p>
      ) : quoteQuery.isPending ? (
        <p role="status" className="mt-4 font-13-rg text-white/60">환불 가능 금액을 확인하는 중입니다.</p>
      ) : quoteQuery.isError ? (
        <p role="alert" className="mt-4 font-13-rg text-red-100">환불 가능 금액을 확인하지 못했습니다. 잠시 후 다시 시도해주세요.</p>
      ) : quoteQuery.data?.eligible && quoteQuery.data.amountKrw > 0 ? (
        <div className="mt-4 space-y-3">
          <p className="font-14-md text-white/85">
            환불 가능 금액 {quoteQuery.data.amountKrw.toLocaleString('ko-KR')}원 · 지급된 {transaction.productCode === 'TOP_UP_7000' ? '7,000 크레딧' : '서비스 이용권 23회'} 회수
          </p>
          <button
            type="button"
            disabled={refundMutation.isPending}
            onClick={requestRefund}
            className="rounded-full border border-highlight/40 px-4 py-2 font-13-md text-highlight disabled:cursor-not-allowed disabled:opacity-50"
          >
            {refundMutation.isPending ? '환불 요청 중…' : `${quoteQuery.data.amountKrw.toLocaleString('ko-KR')}원 전액 환불 요청`}
          </button>
        </div>
      ) : (
        <p className="mt-4 font-13-rg text-white/60">{refundQuoteReasonLabel(quoteQuery.data?.reason ?? null)}</p>
      )}
      {refundMutation.isError ? (
        <p role="alert" className="mt-3 font-13-rg text-red-100">환불 요청을 확인하지 못했습니다. 상세 상태를 확인한 뒤 다시 시도해주세요.</p>
      ) : null}
    </section>
  )
}

export function BillingTransactionDetail({
  paymentTransactionId,
  onBack,
}: BillingTransactionDetailProps) {
  const [receiptCopyStatus, setReceiptCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const userKey = useAuthStore((state) => state.user?.id ?? 'anonymous')
  const transactionQuery = useBillingTransaction(paymentTransactionId)

  if (transactionQuery.fetchStatus === 'idle' && !transactionQuery.data && !transactionQuery.isError) {
    return <p className="font-14-rg text-white/60">결제 상세는 로그인 후 확인할 수 있습니다.</p>
  }

  if (transactionQuery.isPending) {
    return (
      <section aria-label="결제 상세를 불러오는 중" className="space-y-4">
        <div className="h-10 w-24 animate-pulse rounded-full bg-white/[0.06]" />
        <div className="h-80 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
      </section>
    )
  }

  if (transactionQuery.isError || !transactionQuery.data) {
    return (
      <section className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5">
        <p className="font-14-md text-red-100">결제 상세를 불러오지 못했습니다.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { void transactionQuery.refetch() }}
            className="rounded-full border border-red-200/20 px-4 py-2 font-13-md text-red-50 transition-colors hover:bg-red-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            다시 시도
          </button>
          <button
            type="button"
            onClick={onBack}
            className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/75 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            목록으로
          </button>
        </div>
      </section>
    )
  }

  const viewModel = createBillingDetailViewModel(transactionQuery.data)
  const copyReceiptUrl = async () => {
    if (!viewModel.receiptUrl) return
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API unavailable')
      await navigator.clipboard.writeText(viewModel.receiptUrl)
      setReceiptCopyStatus('copied')
    } catch {
      setReceiptCopyStatus('failed')
    }
  }

  return (
    <section aria-labelledby="billing-transaction-detail-title" className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-13-md text-white/75 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden />
        뒤로
      </button>

      <div>
        <p className="font-13-md text-white/50">결제 상세</p>
        <h3 id="billing-transaction-detail-title" className="mt-2 font-20-md text-white">
          {viewModel.productLabel}
        </h3>
        <p className="mt-2 font-13-rg text-white/45">{viewModel.displayReference}</p>
      </div>

      <dl className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:grid-cols-2">
        <div>
          <dt className="font-12-md text-white/45">결제 금액</dt>
          <dd className="mt-1 font-18-md text-white">{viewModel.amountLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">결제 상태</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.statusLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">결제일</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.paidAtLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">생성일</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.createdAtLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">서비스 기간</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.servicePeriodLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">상태 변경일</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.statusChangedAtLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">환불 금액</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.refundedAmountLabel}</dd>
        </div>
        <div>
          <dt className="font-12-md text-white/45">남은 금액</dt>
          <dd className="mt-1 font-14-md text-white/80">{viewModel.remainingAmountLabel}</dd>
        </div>
      </dl>

      {viewModel.refundStatusLabel ? (
        <p className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 font-13-md text-white/70">
          환불 상태: {viewModel.refundStatusLabel}
        </p>
      ) : null}

      {transactionQuery.data.productCode === 'TOP_UP_7000'
        || transactionQuery.data.productCode === 'SERVICE_PASS_7000' ? (
        <OneTimeRefundSection
          key={`${userKey}:${transactionQuery.data.paymentTransactionId}`}
          transaction={transactionQuery.data}
        />
      ) : null}

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <p className="font-13-md text-white/50">영수증</p>
        {viewModel.canOpenReceipt && viewModel.receiptUrl ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={viewModel.receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-full bg-highlight px-4 py-2 font-13-md text-brand transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              PG 영수증 보기
            </a>
            <button
              type="button"
              onClick={() => { void copyReceiptUrl() }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-13-md text-white/75 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              <Clipboard className="h-4 w-4" strokeWidth={1.6} aria-hidden />
              영수증 링크 복사
            </button>
            <span role="status" className="basis-full font-13-rg text-white/60">
              {receiptCopyStatus === 'copied'
                ? '영수증 링크를 복사했습니다'
                : receiptCopyStatus === 'failed'
                  ? '링크를 복사하지 못했습니다'
                  : ''}
            </span>
          </div>
        ) : (
          <p className="mt-3 font-13-rg text-white/60">{viewModel.receiptNotice}</p>
        )}
      </div>
    </section>
  )
}
