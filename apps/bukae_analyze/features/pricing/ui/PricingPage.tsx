'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { useCreditAccount } from '@/features/creditAccount/hooks/state/useCreditAccount'
import type { ProductViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'
import { PricingPlanCard } from './PricingPlanCard'
import { ProBillingToggle, type BillingPeriod } from './ProBillingToggle'

function amountFromLabel(label: string): string | null {
  return /\d[\d,]*원/.exec(label)?.[0] ?? null
}

function monthlyPriceLabel(product: ProductViewModel): string {
  const amount = amountFromLabel(product.monthlyEquivalentLabel ?? product.priceLabel)
  return amount ? `${amount} / 월` : `${product.priceLabel} / 월`
}

function sixMonthTotalLabel(product: ProductViewModel): string {
  const amount = amountFromLabel(product.priceLabel)
  return amount ? `${product.termLabel} ${amount}` : product.priceLabel
}

function displayPlanLabel(planLabel: string): string {
  return planLabel.length ? `${planLabel.slice(0, 1).toUpperCase()}${planLabel.slice(1)}` : planLabel
}

function PricingPageSkeleton() {
  return (
    <div className="grid animate-pulse gap-4 md:grid-cols-2" aria-label="요금제 정보를 불러오는 중">
      <div className="h-80 rounded-3xl border border-white/10 bg-white/[0.05]" />
      <div className="h-80 rounded-3xl border border-white/10 bg-white/[0.05]" />
    </div>
  )
}

export function PricingPage() {
  const accountQuery = useCreditAccount()
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('sixMonth')
  const account = accountQuery.viewModel

  return (
    <main className="min-h-screen px-5 py-12 text-white sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-start justify-between gap-6">
          <div>
            <p className="font-13-md text-white/55">Bukae 요금제</p>
            <h1 className="mt-2 font-fluid-32-md">필요한 만큼, 더 오래 만들어요</h1>
            <p className="mt-3 max-w-2xl font-15-rg leading-7 text-white/60">
              현재 계정 상태와 서버 카탈로그 기준 가격을 확인할 수 있어요.
            </p>
          </div>
          <Link
            href="/my-page"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 font-13-md text-white/70 transition-colors hover:border-highlight/50 hover:text-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            <ArrowLeft aria-hidden size={16} strokeWidth={1.8} />
            돌아가기
          </Link>
        </header>

        {accountQuery.isPending ? <div className="mt-8"><PricingPageSkeleton /></div> : null}

        {accountQuery.isError && !account ? (
          <div className="mt-8 rounded-3xl border border-red-200/30 bg-red-500/10 p-6">
            <p className="font-14-md text-red-100">요금제 정보를 불러오지 못했습니다.</p>
            <button
              type="button"
              onClick={() => { void accountQuery.refetch() }}
              className="mt-4 rounded-full border border-red-200/30 px-4 py-2 font-13-md text-red-50 transition-colors hover:bg-red-100/10"
            >
              다시 시도
            </button>
          </div>
        ) : null}

        {account ? (
          <div className="mt-8 space-y-6">
            <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <p className="font-13-md text-white/55">Pro 구독 기간</p>
                <p className="mt-1 font-16-md text-white">원하는 결제 기간을 선택하세요</p>
              </div>
              <ProBillingToggle value={billingPeriod} onChange={setBillingPeriod} />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <PricingPlanCard
                plan="Beta"
                price="0원 / 월"
                description={account.subscriptionDescription}
                features={[
                  `현재 플랜: ${displayPlanLabel(account.planLabel)}`,
                  `${account.balanceLabel} 크레딧`,
                  account.topUpAction.description,
                ]}
                action={{ label: '이용 중', disabled: true }}
              />
              <PricingPlanCard
                plan="Pro"
                price={billingPeriod === 'sixMonth'
                  ? monthlyPriceLabel(account.products.sixMonth)
                  : monthlyPriceLabel(account.products.monthly)}
                badge={billingPeriod === 'sixMonth' ? account.products.sixMonth.discountLabel ?? undefined : undefined}
                highlighted
                description="매월 크레딧을 받고 더 많은 프로젝트를 만들어 보세요."
                features={billingPeriod === 'sixMonth'
                  ? [
                      sixMonthTotalLabel(account.products.sixMonth),
                      account.products.sixMonth.creditLabel,
                      account.products.sixMonth.creditValidityLabel,
                    ]
                  : [
                      `${account.products.monthly.termLabel} 단위 결제`,
                      account.products.monthly.creditLabel,
                      account.products.monthly.creditValidityLabel,
                    ]}
                action={{ label: '결제 준비 중', disabled: true }}
              />
            </div>
          </div>
        ) : null}
      </div>
    </main>
  )
}
