'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Sparkles } from 'lucide-react'
import { useCreditAccount } from '@/features/creditAccount/hooks/state/useCreditAccount'
import { useTossCheckout } from '@/features/billing/hooks/useTossCheckout'
import { formatTossCheckoutError } from '@/features/billing/lib/formatTossCheckoutError'
import type { ProductViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'
import { TopUpCard } from '@/features/creditAccount/ui/TopUpCard'
import { ServicePassCard } from '@/features/creditAccount/ui/ServicePassCard'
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

function discountBadgeLabel(product: ProductViewModel): string | undefined {
  return product.discountLabel?.replace(/^월간 대비 /, '')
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
  const checkoutMutation = useTossCheckout()
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('sixMonth')
  const account = accountQuery.viewModel
  const isCurrentPro = account?.membershipState === 'PRO'
  const isRecoveryPending = account?.membershipState === 'RECOVERY_PENDING'
  const proActionLabel = isCurrentPro
    ? '이용 중'
    : isRecoveryPending
      ? '확인 중'
      : checkoutMutation.isPending
        ? '결제 처리 중'
        : account?.purchaseEnabled
          ? 'Pro 구독하기'
          : '결제 준비 중'
  const proActionNotice = billingPeriod === 'sixMonth'
    ? '월간 결제보다 6개월 동안 36,000원 아낄 수 있어요'
    : '6개월 결제로 바꾸면 6개월마다 36,000원 절약돼요. 기능은 두 플랜 모두 동일해요'
  const proActionNoticeIcon = billingPeriod === 'sixMonth'
    ? <Sparkles aria-hidden size={15} strokeWidth={2.2} className="shrink-0 text-yellow-200" />
    : undefined

  function purchasePro() {
    if (!account || isCurrentPro || !account.purchaseEnabled || checkoutMutation.isPending) return
    checkoutMutation.mutate(
      billingPeriod === 'sixMonth'
        ? account.products.sixMonth.productCode
        : account.products.monthly.productCode,
    )
  }

  function purchaseTopUp() {
    if (!account?.topUpEnabled || checkoutMutation.isPending) return
    checkoutMutation.mutate('TOP_UP_7000')
  }

  function purchaseServicePass() {
    if (!account?.purchaseEnabled || checkoutMutation.isPending) return
    checkoutMutation.mutate('SERVICE_PASS_7000')
  }

  return (
    <main className="min-h-screen px-5 py-12 text-white sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-start justify-between gap-6">
          <div>
            <p className="font-13-md text-white/55">Bukae 요금제</p>
            <h1 className="mt-2 font-fluid-32-md">필요한 만큼, 더 오래 만들어요</h1>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 px-4 py-2 font-13-md text-white/70 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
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
              <ProBillingToggle
                value={billingPeriod}
                onChange={setBillingPeriod}
                sixMonthDiscountLabel={discountBadgeLabel(account.products.sixMonth)}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <PricingPlanCard
                plan="Beta"
                price="0원 / 월"
                description={account.subscriptionDescription}
                features={[
                  `기본 ${account.betaInitialCreditsLabel} 크레딧 제공`,
                  '계정당 1회 지급',
                  '크레딧 소진 전까지 핵심 기능 이용',
                ]}
                featureIcon={<Check aria-hidden size={16} strokeWidth={2.5} className="shrink-0 text-emerald-400" />}
                action={{ label: account.membershipState === 'BETA' ? '이용 중' : 'Beta 플랜', disabled: true }}
              />
              <PricingPlanCard
                plan="Pro"
                price={billingPeriod === 'sixMonth'
                  ? monthlyPriceLabel(account.products.sixMonth)
                  : monthlyPriceLabel(account.products.monthly)}
                priceDetail={billingPeriod === 'sixMonth'
                  ? sixMonthTotalLabel(account.products.sixMonth)
                  : undefined}
                highlighted
                description="매월 크레딧을 받고 더 많은 프로젝트를 만들어 보세요."
                features={[
                  `${billingPeriod === 'sixMonth'
                    ? account.products.sixMonth.creditLabel
                    : account.products.monthly.creditLabel} 지급`,
                  '구독 중 추가 크레딧 충전 가능',
                  '신규 기능 및 AI 모델 얼리 액세스',
                  '분석 결과 2배 장기 보관',
                ]}
                featureIcon={<Check aria-hidden size={16} strokeWidth={2.5} className="shrink-0 text-emerald-400" />}
                actionNotice={proActionNotice}
                actionNoticeIcon={proActionNoticeIcon}
                action={{
                  label: proActionLabel,
                  disabled: isCurrentPro
                    || isRecoveryPending
                    || !account.purchaseEnabled
                    || checkoutMutation.isPending,
                  onClick: purchasePro,
                }}
              />
            </div>

            {checkoutMutation.isError ? (
              <p role="alert" className="font-13-md text-red-100">
                {formatTossCheckoutError(checkoutMutation.error)}
              </p>
            ) : null}

            <ServicePassCard
              priceLabel={account.topUp.priceLabel}
              expiryLabel={account.topUp.expiryLabel}
              enabled={account.purchaseEnabled}
              isPending={checkoutMutation.isPending}
              onPurchase={purchaseServicePass}
            />
            <TopUpCard
              priceLabel={account.topUp.priceLabel}
              creditLabel={account.topUp.creditLabel}
              availabilityLabel={account.topUpAvailabilityLabel}
              enabled={account.topUpEnabled}
              isPending={checkoutMutation.isPending}
              onPurchase={purchaseTopUp}
            />
          </div>
        ) : null}
      </div>
    </main>
  )
}
