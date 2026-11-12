'use client'

import { isRetryableReadError } from '@/lib/errors/appError'
import { useState } from 'react'
import { ArrowLeft, Clipboard } from 'lucide-react'
import { useBillingTransaction } from '@/features/billing/hooks/useBillingTransaction'
import { createBillingDetailViewModel } from '@/features/billing/lib/createBillingViewModel'

export interface BillingTransactionDetailProps {
  paymentTransactionId: string
  onBack: () => void
}

export function BillingTransactionDetail({
  paymentTransactionId,
  onBack,
}: BillingTransactionDetailProps) {
  const [receiptCopyStatus, setReceiptCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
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

  if (!transactionQuery.data) {
    return (
      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <p className="font-14-md text-white/80">결제 상세를 불러오지 못했습니다.</p>
        <div className="mt-4 flex flex-wrap gap-2">
{isRetryableReadError(transactionQuery.error) ?           <button
            type="button"
            onClick={() => { void transactionQuery.refetch() }}
            className="rounded-full border border-white/20 px-4 py-2 font-13-md text-highlight transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            다시 시도
          </button> : null}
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
      {transactionQuery.isError ? <p role="alert" className="font-13-rg text-white/70">최신 상태를 확인하지 못했어요. {isRetryableReadError(transactionQuery.error) ? <button type="button" onClick={() => { void transactionQuery.refetch() }} className="text-highlight underline">다시 시도</button> : null}</p> : null}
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
