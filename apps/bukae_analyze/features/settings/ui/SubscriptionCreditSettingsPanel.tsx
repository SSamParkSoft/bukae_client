'use client'

import Link from 'next/link'
import { useCreditAccount } from '@/features/creditAccount/hooks/state/useCreditAccount'
import type {
  CreditAccountState,
  CreditAccountViewModel,
} from '@/features/creditAccount/lib/createCreditAccountViewModel'

function subscriptionStatusLabel(state: CreditAccountState): string {
  switch (state) {
    case 'PRO_ACTIVE':
      return '이용 중'
    case 'PRO_CANCEL_SCHEDULED':
      return '해지 예약'
    case 'PRO_RESTRICTED':
      return '확인 중'
    case 'BETA_OR_NO_CURRENT':
      return '무료 플랜'
  }
}

function SubscriptionSettingsCard({ viewModel }: { viewModel: CreditAccountViewModel }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-13-md text-white/50">현재 플랜</p>
          <h4 className="mt-2 font-20-md text-white">{viewModel.subscriptionTitle}</h4>
        </div>
        <span className="rounded-full border border-highlight/30 bg-highlight/10 px-3 py-1 font-12-md text-highlight">
          {subscriptionStatusLabel(viewModel.accountState)}
        </span>
      </div>
      <p className="mt-4 font-14-rg leading-6 text-white/65">{viewModel.subscriptionDescription}</p>
      {viewModel.currentPeriodLabel ? (
        <p className="mt-2 font-13-md text-white/45">{viewModel.currentPeriodLabel}</p>
      ) : null}
      {viewModel.subscriptionAction ? (
        <Link
          href={viewModel.subscriptionAction.href}
          className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-highlight px-4 font-14-md text-brand transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          {viewModel.subscriptionAction.label}
        </Link>
      ) : null}
    </article>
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

  if (accountQuery.isPending) {
    return (
      <section aria-label="구독 및 크레딧을 불러오는 중" className="space-y-4">
        <div className="h-52 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
        <div className="h-52 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
      </section>
    )
  }

  if (accountQuery.isError && !accountQuery.viewModel) {
    return (
      <section className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5">
        <p className="font-14-md text-red-100">구독 및 크레딧 정보를 불러오지 못했습니다.</p>
        <button
          type="button"
          onClick={() => { void accountQuery.refetch() }}
          className="mt-4 rounded-full border border-red-200/20 px-4 py-2 font-13-md text-red-50 transition-colors hover:bg-red-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          다시 시도
        </button>
      </section>
    )
  }

  if (!accountQuery.viewModel) return null

  return (
    <section aria-labelledby="subscription-credit-settings-title" className="space-y-5">
      <div>
        <p className="font-13-md text-white/50">구독 및 크레딧</p>
        <h3 id="subscription-credit-settings-title" className="mt-2 font-20-md text-white">
          구독 및 크레딧
        </h3>
      </div>
      <div className="space-y-4">
        <SubscriptionSettingsCard viewModel={accountQuery.viewModel} />
        <CreditSettingsCard viewModel={accountQuery.viewModel} />
      </div>
    </section>
  )
}
