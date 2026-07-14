'use client'

import { useCreditAccount } from '@/features/creditAccount/hooks/state/useCreditAccount'
import { CreditBalanceCard } from './CreditBalanceCard'
import { ProductCards } from './ProductCards'
import { SubscriptionCard } from './SubscriptionCard'
import { TopUpCard } from './TopUpCard'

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
    <section className="space-y-4" aria-labelledby="credit-account-title">
      <div>
        <h2 id="credit-account-title" className="font-20-md text-white">크레딧과 구독</h2>
        <p className="mt-1 font-14-rg text-white/50">현재 크레딧과 준비 중인 요금제를 확인하세요.</p>
      </div>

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
        <div className="space-y-3">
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
            />
          </div>
          <ProductCards {...accountQuery.viewModel.products} />
          <TopUpCard
            priceLabel={accountQuery.viewModel.topUp.priceLabel}
            creditLabel={accountQuery.viewModel.topUp.creditLabel}
            action={accountQuery.viewModel.topUpAction}
          />
        </div>
      ) : null}
    </section>
  )
}

