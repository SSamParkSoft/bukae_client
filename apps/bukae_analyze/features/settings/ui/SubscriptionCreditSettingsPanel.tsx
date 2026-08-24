'use client'

import { useState } from 'react'
import { useCreditAccount } from '@/features/creditAccount/hooks/state/useCreditAccount'
import { useBillingSubscription } from '@/features/billing/hooks/useBillingSubscription'
import { useBillingSubscriptionMutations } from '@/features/billing/hooks/useBillingSubscriptionMutations'
import { useBillingRefundQuote } from '@/features/billing/hooks/useBillingRefundQuote'
import { SubscriptionCard } from '@/features/creditAccount/ui/SubscriptionCard'
import type { CreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'
import type { BillingRefundQuote, BillingSubscription } from '@/lib/types/domain/billing'

function formatDate(value: string | null): string | null {
  return value ? value.slice(0, 10).replaceAll('-', '.') : null
}

function refundStatusLabel(status: 'NONE' | 'PROCESSING' | 'COMPLETED' | 'REVIEW_REQUIRED'): string {
  switch (status) {
    case 'NONE': return '환불 요청 없음'
    case 'PROCESSING': return '환불 처리 중'
    case 'COMPLETED': return '환불 완료'
    case 'REVIEW_REQUIRED': return '환불 확인 필요'
  }
}

const REFUND_QUOTE_REASON_LABELS: Record<string, string> = {
  REFUND_PROVIDER_UNAVAILABLE: '현재 환불 서비스를 사용할 수 없습니다.',
  SUBSCRIPTION_REFUND_NOT_ALLOWED: '이 구독은 환불 대상이 아닙니다.',
  RENEWAL_IN_PROGRESS: '자동 갱신 처리 중에는 환불할 수 없습니다.',
  CREDIT_RESERVATION_IN_PROGRESS: '크레딧 사용 정리가 끝난 뒤 환불 가능 금액을 확인할 수 있습니다.',
  NO_REFUNDABLE_PERIODS: '환불 가능한 이용 기간이 없습니다.',
}

function refundQuoteReasonLabel(reason: string | null): string {
  return reason ? REFUND_QUOTE_REASON_LABELS[reason] ?? '현재 환불 가능 금액을 확인할 수 없습니다.'
    : '현재 환불 가능 금액을 확인할 수 없습니다.'
}

const REFUND_REVIEW_REASON_LABELS: Record<string, string> = {
  SUBSCRIPTION_REFUND_CALL_EXCEPTION: '환불 처리 중 문제가 발생해 확인하고 있습니다.',
  SUBSCRIPTION_REFUND_STATUS_EXCEPTION: '환불 상태 확인 중 문제가 발생했습니다.',
  SUBSCRIPTION_REFUND_PROVIDER_REJECTED: '결제사에서 환불을 확인하지 못했습니다.',
  SUBSCRIPTION_REFUND_COMPENSATION_FAILED: '환불 정산 확인이 필요합니다.',
  SUBSCRIPTION_REFUND_UNKNOWN: '환불 상태를 확인하고 있습니다.',
}

function refundReviewReasonLabel(reason: string): string {
  if (REFUND_REVIEW_REASON_LABELS[reason]) return REFUND_REVIEW_REASON_LABELS[reason]
  if (reason.startsWith('SUBSCRIPTION_REFUND_PROVIDER_')) {
    return '결제사에서 환불 상태를 확인하고 있습니다.'
  }
  if (reason.startsWith('SUBSCRIPTION_REFUND_RECONCILED_')) {
    return '환불 결과를 확인하고 있습니다.'
  }
  return '환불 상태를 확인하고 있습니다.'
}

function subscriptionStatusLabel(status: BillingSubscription['status']): string {
  switch (status) {
    case 'ACTIVE': return '이용 중'
    case 'CANCEL_SCHEDULED': return '해지 예약'
    case 'REFUND_PENDING': return '환불 처리 중'
    case 'REVIEW_REQUIRED': return '확인 필요'
    case 'ENDED': return '종료됨'
    case 'REFUNDED': return '환불 완료'
  }
}

function SubscriptionSettingsCard({
  viewModel,
  subscription,
  onCancel,
  onResume,
  onRefund,
  onRemovePaymentMethod,
  refundQuote,
  isRefundQuotePending,
  isMutating,
}: {
  viewModel: CreditAccountViewModel
  subscription: BillingSubscription
  onCancel: () => void
  onResume: () => void
  onRefund: () => void
  onRemovePaymentMethod: () => void
  refundQuote: BillingRefundQuote | undefined
  isRefundQuotePending: boolean
  isMutating: boolean
}) {
  const nextBillingLabel = subscription.nextBillingAt
    ? `다음 결제일 ${formatDate(subscription.nextBillingAt)}`
    : null
  const paymentMethodLabel = subscription.paymentMethod
    ? `결제수단 ${[subscription.paymentMethod.cardCompany, subscription.paymentMethod.cardNumberMasked]
      .filter(Boolean)
      .join(' ') || '등록된 카드'}`
    : null
  const canRemovePaymentMethod = (
    (subscription.status === 'ENDED' || subscription.status === 'REFUNDED')
    && subscription.paymentMethod !== null
    && subscription.paymentMethod.status !== 'DELETED'
  )
  const isRecoveryPending = viewModel.membershipState === 'RECOVERY_PENDING'
  const refundEligible = Boolean(
    refundQuote?.eligible
    && refundQuote.amountKrw > 0
    && subscription.refund.status === 'NONE',
  )
  const subscriptionTitle = subscription.productCode === 'PRO_SIX_MONTH' ? 'Pro 6개월' : 'Pro 월간'
  const serviceEndLabel = formatDate(subscription.serviceEndAt)
  const subscriptionDescription = subscription.status === 'ENDED' || subscription.status === 'REFUNDED'
    ? `${serviceEndLabel ?? '이전 기간'}에 종료된 Pro 구독입니다.`
    : serviceEndLabel
      ? `${serviceEndLabel}까지 Pro 구독을 이용할 수 있어요.`
      : viewModel.subscriptionDescription

  return (
    <div className="space-y-3">
      <SubscriptionCard
        state={viewModel.accountState}
        title={subscriptionTitle}
        description={subscriptionDescription}
        currentPeriodLabel={viewModel.currentPeriodLabel}
        action={null}
        topUpAction={null}
        nextBillingLabel={nextBillingLabel}
        paymentMethodLabel={paymentMethodLabel}
        statusLabel={subscriptionStatusLabel(subscription.status)}
      />
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <div className="flex flex-wrap items-center gap-2">
          {!isRecoveryPending && subscription.cancellationScheduled ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onResume}
              className="rounded-full border border-highlight/40 px-4 py-2 font-13-md text-highlight disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isMutating ? '처리 중…' : '해지 철회'}
            </button>
          ) : !isRecoveryPending && subscription.status === 'ACTIVE' ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onCancel}
              className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isMutating ? '처리 중…' : '구독 해지 예약'}
            </button>
          ) : null}
          {subscription.paymentMethod?.reRegistrationRequired || subscription.reRegistrationRequired ? (
            <span className="rounded-full border border-yellow-300/30 bg-yellow-300/10 px-3 py-1 font-12-md text-yellow-100">
              결제수단 재등록 필요
            </span>
          ) : null}
          {subscription.productCode === 'PRO_SIX_MONTH'
            && (subscription.status === 'ACTIVE' || subscription.status === 'CANCEL_SCHEDULED')
            && refundEligible
            && !isRecoveryPending ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onRefund}
              className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {refundQuote?.amountKrw.toLocaleString('ko-KR')}원 환불 요청
            </button>
          ) : null}
          {canRemovePaymentMethod ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onRemovePaymentMethod}
              className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              결제수단 삭제
            </button>
          ) : null}
        </div>
        {subscription.cancellationScheduled && subscription.cancellationEffectiveAt ? (
          <p className="mt-3 font-13-rg text-white/55">
            {formatDate(subscription.cancellationEffectiveAt)}에 구독이 종료됩니다.
          </p>
        ) : null}
        <p className="mt-3 font-13-rg text-white/55">
          환불 {subscription.refund.amountKrw.toLocaleString('ko-KR')}원 · {refundStatusLabel(subscription.refund.status)}
        </p>
        {subscription.refund.reviewReason ? (
          <p className="mt-2 font-12-rg text-yellow-100/70">
            {refundReviewReasonLabel(subscription.refund.reviewReason)}
          </p>
        ) : null}
        {subscription.productCode === 'PRO_SIX_MONTH'
          && (subscription.status === 'ACTIVE' || subscription.status === 'CANCEL_SCHEDULED')
          && isRefundQuotePending ? (
          <p className="mt-2 font-12-rg text-white/45">환불 가능 금액을 확인하는 중입니다.</p>
        ) : null}
        {subscription.productCode === 'PRO_SIX_MONTH'
          && (subscription.status === 'ACTIVE' || subscription.status === 'CANCEL_SCHEDULED')
          && !isRefundQuotePending
          && !refundEligible
          && refundQuote?.reason ? (
          <p className="mt-2 font-12-rg text-white/45">{refundQuoteReasonLabel(refundQuote.reason)}</p>
        ) : null}
        {subscription.paymentMethod && !canRemovePaymentMethod && subscription.status !== 'ACTIVE' ? (
          <p className="mt-2 font-12-rg text-white/45">
            결제수단 삭제는 구독 상태가 정리된 후 지원됩니다.
          </p>
        ) : null}
      </div>
    </div>
  )
}

function CreditSettingsCard({ viewModel }: { viewModel: CreditAccountViewModel }) {
  const breakdown = [
    ['Beta 크레딧', viewModel.balanceBreakdown.beta],
    ['Pro 크레딧', viewModel.balanceBreakdown.proPlan],
    ['충전 크레딧', viewModel.balanceBreakdown.topUp],
  ] as const

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <p className="font-13-md text-white/50">사용 가능한 크레딧</p>
      <p className="mt-2 font-fluid-28-md text-white">{viewModel.balanceLabel}</p>
      <dl className="mt-6 space-y-2 border-t border-white/10 pt-4">
        {breakdown.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4">
            <dt className="font-13-md text-white/50">{label}</dt>
            <dd className="font-14-md text-white/80">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 font-12-rg text-white/40">
        {viewModel.nearestExpiryLabel
          ? `가장 가까운 소멸 예정일 ${viewModel.nearestExpiryLabel}`
          : '현재 소멸 예정 크레딧이 없어요.'}
      </p>
    </article>
  )
}

export function SubscriptionCreditSettingsPanel() {
  const accountQuery = useCreditAccount()
  const subscriptionQuery = useBillingSubscription()
  const mutations = useBillingSubscriptionMutations()
  const refundQuoteQuery = useBillingRefundQuote(subscriptionQuery.data)
  const [actionError, setActionError] = useState(false)

  const runMutation = (action: () => Promise<unknown>, onFailure?: () => void) => {
    setActionError(false)
    void action().catch(() => {
      setActionError(true)
      onFailure?.()
    })
  }

  const isPending = accountQuery.isPending || subscriptionQuery.isPending
  const hasQueryError = accountQuery.isError || subscriptionQuery.isError
  return (
    <section aria-labelledby="subscription-credit-settings-title" className="space-y-5">
      <div>
        <p className="font-13-md text-white/50">구독 및 크레딧</p>
        <h3 id="subscription-credit-settings-title" className="mt-2 font-20-md text-white">
          구독 및 크레딧
        </h3>
      </div>
      {isPending ? (
        <div className="space-y-4" aria-label="구독 및 크레딧을 불러오는 중" aria-busy="true">
          <div className="h-52 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
          <div className="h-52 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
        </div>
      ) : hasQueryError && (!accountQuery.viewModel || subscriptionQuery.isError) ? (
        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5">
          <p className="font-14-md text-red-100">구독 및 크레딧 정보를 불러오지 못했습니다.</p>
          <button
            type="button"
            onClick={() => { void Promise.all([accountQuery.refetch(), subscriptionQuery.refetch()]) }}
            className="mt-4 rounded-full border border-red-200/20 px-4 py-2 font-13-md text-red-50 transition-colors hover:bg-red-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            다시 시도
          </button>
        </div>
      ) : accountQuery.viewModel && subscriptionQuery.data ? (
        <div className="space-y-4">
          <SubscriptionSettingsCard
            viewModel={accountQuery.viewModel}
            subscription={subscriptionQuery.data}
            onCancel={() => runMutation(() => mutations.cancel.mutateAsync(subscriptionQuery.data!.subscriptionId))}
            onResume={() => runMutation(() => mutations.resume.mutateAsync(subscriptionQuery.data!.subscriptionId))}
            onRefund={() => {
              const quote = refundQuoteQuery.data
              if (quote?.eligible && quote.amountKrw > 0 && window.confirm(
                `${quote.amountKrw.toLocaleString('ko-KR')}원 환불을 요청할까요? 환불 요청 후에는 되돌릴 수 없습니다.`,
              )) {
                runMutation(
                  () => mutations.refund.mutateAsync({
                    subscriptionId: subscriptionQuery.data!.subscriptionId,
                    expectedAmountKrw: quote.amountKrw,
                  }),
                  () => {
                    void subscriptionQuery.refetch()
                    void refundQuoteQuery.refetch()
                  },
                )
              }
            }}
            onRemovePaymentMethod={() => {
              const paymentMethodId = subscriptionQuery.data?.paymentMethod?.paymentMethodId
              if (paymentMethodId && window.confirm('결제수단을 삭제할까요?')) {
                runMutation(() => mutations.removePaymentMethod.mutateAsync(paymentMethodId))
              }
            }}
            refundQuote={refundQuoteQuery.data}
            isRefundQuotePending={refundQuoteQuery.isPending}
            isMutating={mutations.cancel.isPending || mutations.resume.isPending || mutations.refund.isPending || mutations.removePaymentMethod.isPending}
          />
          <CreditSettingsCard viewModel={accountQuery.viewModel} />
          {actionError ? (
            <p role="alert" className="font-13-rg text-red-100">요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.</p>
          ) : null}
        </div>
      ) : accountQuery.viewModel ? (
        <div className="space-y-4">
          <SubscriptionCard
            state={accountQuery.viewModel.accountState}
            title={accountQuery.viewModel.subscriptionTitle}
            description={accountQuery.viewModel.subscriptionDescription}
            currentPeriodLabel={accountQuery.viewModel.currentPeriodLabel}
            action={accountQuery.viewModel.subscriptionAction}
            topUpAction={accountQuery.viewModel.topUpAction}
          />
          <CreditSettingsCard viewModel={accountQuery.viewModel} />
        </div>
      ) : null}
    </section>
  )
}
