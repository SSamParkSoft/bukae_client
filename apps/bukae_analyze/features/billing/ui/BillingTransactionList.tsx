'use client'

import { isRetryableReadError } from '@/lib/errors/appError'
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useBillingTransactions } from '@/features/billing/hooks/useBillingTransactions'
import { createBillingSummaryViewModel } from '@/features/billing/lib/createBillingViewModel'

const PAGE_SIZE = 20

export interface BillingTransactionListProps {
  onSelect: (paymentTransactionId: string) => void
}

export function BillingTransactionList({ onSelect }: BillingTransactionListProps) {
  const [page, setPage] = useState(0)
  const transactionsQuery = useBillingTransactions(page, PAGE_SIZE)

  if (transactionsQuery.fetchStatus === 'idle' && !transactionsQuery.data && !transactionsQuery.isError) {
    return (
      <p className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 font-14-rg text-white/60">
        결제내역은 로그인 후 확인할 수 있습니다.
      </p>
    )
  }

  if (transactionsQuery.isPending) {
    return (
      <section aria-label="결제내역을 불러오는 중" className="space-y-3">
        <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
        <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
      </section>
    )
  }

  if (transactionsQuery.isError && !transactionsQuery.data) {
    return (
      <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <p className="font-14-md text-white/80">결제내역을 불러오지 못했습니다.</p>
{isRetryableReadError(transactionsQuery.error) ?         <button
          type="button"
          onClick={() => { void transactionsQuery.refetch() }}
          className="mt-4 rounded-full border border-white/20 px-4 py-2 font-13-md text-highlight transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          다시 시도
        </button> : null}
      </section>
    )
  }

  const pageData = transactionsQuery.data
  if (!pageData || pageData.items.length === 0) {
    return (
      <p className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 font-14-rg text-white/60">
        아직 결제내역이 없습니다.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {transactionsQuery.isError ? <p role="alert" className="font-13-rg text-white/70">최신 상태를 확인하지 못했어요. {isRetryableReadError(transactionsQuery.error) ? <button type="button" onClick={() => { void transactionsQuery.refetch() }} className="text-highlight underline">다시 시도</button> : null}</p> : null}
      <div className="space-y-3">
        {pageData.items.map((transaction) => {
          const viewModel = createBillingSummaryViewModel(transaction)
          return (
            <button
              key={viewModel.paymentTransactionId}
              type="button"
              aria-label={viewModel.accessibleName}
              onClick={() => onSelect(viewModel.paymentTransactionId)}
              className="flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition-colors hover:border-highlight/50 hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-15-md text-white">{viewModel.productLabel}</span>
                  {viewModel.testLabel ? (
                    <span className="rounded-full border border-highlight/30 bg-highlight/10 px-2 py-1 font-11-md text-highlight">
                      {viewModel.testLabel}
                    </span>
                  ) : null}
                </span>
                <span className="mt-2 block font-13-rg text-white/50">
                  {viewModel.paidAtLabel !== '-' ? viewModel.paidAtLabel : viewModel.createdAtLabel}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-15-md text-white">{viewModel.amountLabel}</span>
                <span className="mt-1 block font-13-rg text-white/55">{viewModel.statusLabel}</span>
              </span>
            </button>
          )
        })}
      </div>

      {pageData.totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-2" aria-label="결제내역 페이지">
          <button
            type="button"
            aria-label="이전 페이지"
            onClick={() => setPage((current) => Math.max(0, current - 1))}
            disabled={!pageData.hasPrevious}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.6} aria-hidden />
            이전
          </button>
          <span className="font-13-md text-white/60">{pageData.page + 1} / {pageData.totalPages}</span>
          <button
            type="button"
            aria-label="다음 페이지"
            onClick={() => setPage((current) => current + 1)}
            disabled={!pageData.hasNext}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 px-3 font-13-md text-white/60 transition-colors hover:border-highlight/50 hover:text-highlight disabled:cursor-not-allowed disabled:opacity-35"
          >
            다음
            <ChevronRight className="h-4 w-4" strokeWidth={1.6} aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  )
}
