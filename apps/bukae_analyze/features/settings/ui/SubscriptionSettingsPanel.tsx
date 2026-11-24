'use client'

import { isRetryableReadError } from '@/lib/errors/appError'

import { useState } from 'react'
import { useUserPlan } from '@/features/plan/hooks/useUserPlan'
import { PlanCard, type PlanCardState } from '@/features/plan/ui/PlanCard'
import { getPlanGift } from '@/features/plan/viewmodel/planGift'
import { useBillingSubscription } from '@/features/billing/hooks/useBillingSubscription'
import { useBillingSubscriptionMutations } from '@/features/billing/hooks/useBillingSubscriptionMutations'
import { useBillingRefundQuote } from '@/features/billing/hooks/useBillingRefundQuote'
import type { BillingRefundQuote, BillingSubscription } from '@/lib/types/domain/billing'
import type { UserPlan } from '@/lib/types/domain/plan'

function formatDate(value: string | null): string | null {
  return value ? value.slice(0, 10).replaceAll('-', '.') : null
}

function planCardState(plan: UserPlan, subscription: BillingSubscription | null): PlanCardState {
  if (plan.membershipState === 'RECOVERY_PENDING') return 'RECOVERY_PENDING'
  if (plan.membershipState === 'BETA') return 'BETA'
  return subscription?.cancellationScheduled ? 'PRO_CANCEL_SCHEDULED' : 'PRO'
}

function statusLabel(status: BillingSubscription['status']): string {
  switch (status) {
    case 'ACTIVE': return '이용 중'
    case 'CANCEL_SCHEDULED': return '해지 예약'
    case 'REFUND_PENDING': return '환불 처리 중'
    case 'REVIEW_REQUIRED': return '확인 필요'
    case 'ENDED': return '종료됨'
    case 'REFUNDED': return '환불 완료'
  }
}

const REFUND_REASON_LABELS: Record<string, string> = {
  REFUND_PROVIDER_UNAVAILABLE: '현재 환불 서비스를 사용할 수 없습니다.',
  SUBSCRIPTION_REFUND_NOT_ALLOWED: '이 구독은 환불 대상이 아닙니다.',
  RENEWAL_IN_PROGRESS: '자동 갱신 처리 중에는 환불할 수 없습니다.',
  PLAN_OPERATION_IN_PROGRESS: '진행 중인 작업이 끝난 뒤 환불 가능 금액을 확인할 수 있습니다.',
  REFUND_IN_PROGRESS: '이미 환불 처리가 진행 중입니다.',
}

function refundReason(reason: string): string {
  return REFUND_REASON_LABELS[reason] ?? '현재 환불 가능 금액을 확인할 수 없습니다.'
}

function SubscriptionActions({
  plan,
  subscription,
  quote,
  quotePending,
}: {
  plan: UserPlan
  subscription: BillingSubscription
  quote: BillingRefundQuote | undefined
  quotePending: boolean
}) {
  const mutations = useBillingSubscriptionMutations()
  const [actionError, setActionError] = useState(false)
  const isMutating = mutations.cancel.isPending
    || mutations.resume.isPending
    || mutations.refund.isPending
    || mutations.removePaymentMethod.isPending
  const recoveryPending = plan.membershipState === 'RECOVERY_PENDING'
  const canRemovePaymentMethod = ['ENDED', 'REFUNDED'].includes(subscription.status)
    && subscription.paymentMethod !== null
    && subscription.paymentMethod.status !== 'DELETED'

  const run = (action: () => Promise<unknown>) => {
    setActionError(false)
    void action().catch(() => setActionError(true))
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-center gap-2">
        {!recoveryPending && subscription.cancellationScheduled ? (
          <button type="button" disabled={isMutating} onClick={() => run(() => mutations.resume.mutateAsync(subscription.subscriptionId))} className="rounded-full border border-highlight/40 px-4 py-2 font-13-md text-highlight disabled:opacity-50">
            {isMutating ? '처리 중…' : '해지 철회'}
          </button>
        ) : !recoveryPending && subscription.status === 'ACTIVE' ? (
          <button type="button" disabled={isMutating} onClick={() => run(() => mutations.cancel.mutateAsync(subscription.subscriptionId))} className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/70 disabled:opacity-50">
            {isMutating ? '처리 중…' : '구독 해지 예약'}
          </button>
        ) : null}
        {!recoveryPending && quote?.eligible && quote.amountKrw > 0 && subscription.refund.status === 'NONE' ? (
          <button type="button" disabled={isMutating} onClick={() => {
            if (window.confirm(`${quote.amountKrw.toLocaleString('ko-KR')}원 환불을 요청할까요? 환불 요청 후에는 되돌릴 수 없습니다.`)) {
              run(() => mutations.refund.mutateAsync({ subscriptionId: subscription.subscriptionId, expectedAmountKrw: quote.amountKrw }))
            }
          }} className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/70 disabled:opacity-50">
            {quote.amountKrw.toLocaleString('ko-KR')}원 환불 요청
          </button>
        ) : null}
        {canRemovePaymentMethod ? (
          <button type="button" disabled={isMutating} onClick={() => {
            const paymentMethodId = subscription.paymentMethod?.paymentMethodId
            if (paymentMethodId && window.confirm('결제수단을 삭제할까요?')) {
              run(() => mutations.removePaymentMethod.mutateAsync(paymentMethodId))
            }
          }} className="rounded-full border border-white/15 px-4 py-2 font-13-md text-white/70 disabled:opacity-50">
            결제수단 삭제
          </button>
        ) : null}
      </div>
      {quotePending ? <p className="mt-3 font-12-rg text-white/45">환불 가능 금액을 확인하는 중입니다.</p> : null}
      {!quotePending && !quote?.eligible && quote?.reason ? <p className="mt-3 font-12-rg text-white/45">{refundReason(quote.reason)}</p> : null}
      {subscription.refund.status !== 'NONE' ? <p className="mt-3 font-12-rg text-white/55">환불 {subscription.refund.amountKrw.toLocaleString('ko-KR')}원 · {subscription.refund.status === 'PROCESSING' ? '처리 중' : subscription.refund.status === 'COMPLETED' ? '완료' : '확인 필요'}</p> : null}
      {actionError ? <p role="alert" className="mt-3 font-13-rg text-white/80">요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.</p> : null}
    </div>
  )
}

export function SubscriptionSettingsPanel() {
  const planQuery = useUserPlan()
  const subscriptionQuery = useBillingSubscription()
  const pending = planQuery.isPending || subscriptionQuery.isPending
  const error = planQuery.isError || subscriptionQuery.isError
  const plan = planQuery.data
  const gift = getPlanGift(plan)
  const subscription = subscriptionQuery.data ?? null
  const refundQuoteQuery = useBillingRefundQuote(gift?.onlyGift ? null : subscription)
  const historicalSubscription = subscription?.status === 'ENDED' || subscription?.status === 'REFUNDED'
  const showManagement = subscription && (!gift?.onlyGift || historicalSubscription)
  const currentBilling = gift?.onlyGift ? null : subscription
  const endAt = formatDate(currentBilling?.serviceEndAt ?? plan?.currentSubscription?.serviceEndAt ?? null)
  const title = gift?.onlyGift ? 'Pro 선물 이용권' : subscription?.productCode === 'PRO_SIX_MONTH' ? 'Pro 6개월' : plan?.membershipState === 'BETA' ? 'Beta' : 'Pro 월간'
  const nextBillingDate = formatDate(currentBilling?.nextBillingAt ?? null)
  const noNextBilling = gift && plan?.membershipState !== 'RECOVERY_PENDING' && (
    gift.onlyGift || (currentBilling ? currentBilling.nextBillingAt === null : plan?.currentSubscription?.cancellationScheduled)
  )
  const description = plan?.membershipState === 'RECOVERY_PENDING'
    ? '구독 상태를 확인하고 있어요.'
    : plan?.membershipState === 'BETA'
      ? `영상 분석을 ${plan.betaTrial.limit}회 체험할 수 있어요. 남은 횟수 ${plan.betaTrial.available}회.`
      : gift?.onlyGift
        ? '선물 이용 기간이 끝나면 Beta 플랜으로 전환돼요.'
        : endAt ? `${endAt}까지 Pro 구독을 이용할 수 있어요.` : 'Pro 구독을 이용 중이에요.'

  return (
    <section aria-labelledby="subscription-settings-title" className="space-y-5">
      <div>
        <p className="font-13-md text-white/50">구독</p>
        <h3 id="subscription-settings-title" className="mt-2 font-20-md text-white">구독</h3>
      </div>
      {pending ? <div className="h-52 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" aria-label="구독 정보를 불러오는 중" /> : null}
      {error && !plan ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="font-14-md text-white/80">구독 정보를 불러오지 못했습니다.</p>
          <button hidden={!isRetryableReadError(planQuery.error) && !isRetryableReadError(subscriptionQuery.error)} type="button" onClick={() => { void Promise.all([planQuery.refetch(), subscriptionQuery.refetch()]) }} className="mt-4 rounded-full border border-white/20 px-4 py-2 font-13-md text-highlight">다시 시도</button>
        </div>
      ) : plan ? (
        <div className="space-y-4">
          {error ? <p role="alert" className="font-13-rg text-white/70">최신 상태를 확인하지 못했어요. <button hidden={!isRetryableReadError(planQuery.error) && !isRetryableReadError(subscriptionQuery.error)} type="button" onClick={() => { void Promise.all([planQuery.refetch(), subscriptionQuery.refetch()]) }} className="text-highlight underline">다시 시도</button></p> : null}
          <PlanCard
            state={planCardState(plan, currentBilling)}
            title={title}
            description={description}
            servicePeriodLabel={endAt ? `이용 기간 종료 ${endAt}` : null}
            giftPeriodLabel={gift?.periodLabel}
            action={plan.membershipState === 'BETA' && plan.purchaseEnabled ? { href: '/pricing', label: 'Pro 구독하기' } : null}
            nextBillingLabel={nextBillingDate ? `다음 결제일 ${nextBillingDate}` : noNextBilling ? '다음 결제 예정 없음' : null}
            paymentMethodLabel={currentBilling?.paymentMethod ? `결제수단 ${[currentBilling.paymentMethod.cardCompany, currentBilling.paymentMethod.cardNumberMasked].filter(Boolean).join(' ') || '등록된 카드'}` : null}
            statusLabel={currentBilling ? statusLabel(currentBilling.status) : undefined}
          />
          {showManagement ? <SubscriptionActions plan={plan} subscription={subscription} quote={refundQuoteQuery.data} quotePending={!gift?.onlyGift && refundQuoteQuery.isPending} /> : null}
        </div>
      ) : null}
    </section>
  )
}
