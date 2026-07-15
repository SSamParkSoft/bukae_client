'use client'

import { useCreditAccount } from '@/features/creditAccount/hooks/state/useCreditAccount'
import { CreditBalanceCard } from './CreditBalanceCard'
import { SubscriptionCard } from './SubscriptionCard'

function CreditAccountSkeleton() {
  return (
    <div className="grid animate-pulse gap-3 lg:grid-cols-2" aria-label="크레딧 계정을 불러오는 중">
      <div className="h-64 rounded-2xl border border-white/10 bg-white/[0.05]" />
      <div className="h-64 rounded-2xl border border-white/10 bg-white/[0.05]" />
    </div>
  )
}

export function CreditAccountSection() {
  const accountQuery = useCreditAccount()

  return (
    <section className="space-y-4" aria-label="크레딧 계정">
      {accountQuery.isPending ? <CreditAccountSkeleton /> : null}

      {accountQuery.isError && !accountQuery.viewModel ? (
        <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5">
          <p className="font-14-md text-red-100">크레딧 계정을 불러오지 못했습니다.</p>
          <button
            type="button"
            onClick={() => { void accountQuery.refetch() }}
            className="mt-4 rounded-full border border-red-200/20 px-4 py-2 font-13-md text-red-50 transition-colors hover:bg-red-100/10"
          >
            다시 시도
          </button>
        </div>
      ) : null}

      {accountQuery.viewModel ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <CreditBalanceCard
            balanceLabel={accountQuery.viewModel.balanceLabel}
            balanceBreakdown={accountQuery.viewModel.balanceBreakdown}
            nearestExpiryLabel={accountQuery.viewModel.nearestExpiryLabel}
          />
          <SubscriptionCard
            state={accountQuery.viewModel.accountState}
            title={accountQuery.viewModel.subscriptionTitle}
            description={accountQuery.viewModel.subscriptionDescription}
            currentPeriodLabel={accountQuery.viewModel.currentPeriodLabel}
            action={accountQuery.viewModel.subscriptionAction}
            topUpAction={accountQuery.viewModel.topUpAction}
            topUp={accountQuery.viewModel.topUp}
          />
        </div>
      ) : null}
    </section>
  )
}
