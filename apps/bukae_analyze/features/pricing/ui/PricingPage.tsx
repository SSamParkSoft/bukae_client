'use client'

import { isRetryableReadError } from '@/lib/errors/appError'

import Link from 'next/link'
import { ArrowLeft, Check } from 'lucide-react'
import { useUserPlan } from '@/features/plan/hooks/useUserPlan'
import { getPlanGift } from '@/features/plan/viewmodel/planGift'
import { useTossCheckout } from '@/features/billing/hooks/useTossCheckout'
import { formatTossCheckoutError } from '@/features/billing/lib/formatTossCheckoutError'
import type { PlanProduct } from '@/lib/types/domain/plan'
import { PricingPlanCard } from './PricingPlanCard'
// import { useState } from 'react'
// import { ProBillingToggle, type BillingPeriod } from './ProBillingToggle'

function monthlyPriceLabel(product: PlanProduct): string {
  return `${product.priceKrw.toLocaleString('ko-KR')}원 / 월`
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
  const planQuery = useUserPlan()
  const checkoutMutation = useTossCheckout()
  // const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly')
  const plan = planQuery.data
  const gift = getPlanGift(plan)
  const isAdmin = plan?.entitlements.adminAccess === true
  const isCurrentPro = plan?.membershipState === 'PRO'
  const isRecoveryPending = plan?.membershipState === 'RECOVERY_PENDING'
  const checkoutBlocked = gift?.onlyGift || (!isAdmin && (isCurrentPro || isRecoveryPending))
  const proActionLabel = checkoutMutation.isPending
    ? '결제 처리 중'
    : gift?.onlyGift
      ? '선물 이용 중'
    : isAdmin
      ? '결제창 열기'
      : isCurrentPro
    ? '이용 중'
    : isRecoveryPending
      ? '확인 중'
        : plan?.purchaseEnabled
          ? 'Pro 시작하기'
          : '결제 준비 중'

  function purchasePro() {
    if (!plan || checkoutBlocked || !plan.purchaseEnabled || checkoutMutation.isPending) return
    checkoutMutation.mutate(plan.catalog.proMonthly.productCode)
  }

  return (
    <main className="min-h-screen px-5 py-12 text-white sm:px-8 lg:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-start justify-between gap-6">
          <div>
            <p className="font-13-md text-white/55">Bukae 요금제</p>
            <h1 className="mt-2 font-fluid-32-md">분석부터 기획까지, 제한 없이</h1>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 px-4 py-2 font-13-md text-white/70 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          >
            <ArrowLeft aria-hidden size={16} strokeWidth={1.8} />
            돌아가기
          </Link>
        </header>

        {planQuery.isPending ? <div className="mt-8"><PricingPageSkeleton /></div> : null}

        {planQuery.isError && !plan ? (
          <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <p className="font-14-md text-white/80">요금제 정보를 불러오지 못했습니다.</p>
            <button
              hidden={!isRetryableReadError(planQuery.error)}
              type="button"
              onClick={() => { void planQuery.refetch() }}
              className="mt-4 rounded-full border border-white/20 px-4 py-2 font-13-md text-highlight transition-colors hover:bg-white/10"
            >
              다시 시도
            </button>
          </div>
        ) : null}

        {planQuery.isError && plan ? <p role="alert" className="mt-6 font-13-rg text-white/70">최신 상태를 확인하지 못했어요. <button hidden={!isRetryableReadError(planQuery.error)} type="button" onClick={() => { void planQuery.refetch() }} className="text-highlight underline">다시 시도</button></p> : null}
        {plan ? (
          <div className="mt-8 space-y-6">
            {/*
              <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <p className="font-13-md text-white/55">Pro 구독 기간</p>
                  <p className="mt-1 font-16-md text-white">원하는 결제 기간을 선택하세요</p>
                </div>
                <ProBillingToggle
                  value={billingPeriod}
                  onChange={setBillingPeriod}
                  sixMonthDiscountLabel={null}
                />
              </div>
            */}

            <div className="grid gap-4 md:grid-cols-2">
              <PricingPlanCard
                plan="Beta"
                price="0원 / 월"
                description="Pro로 구독하고, 무제한 기능을 누려보세요."
                features={[
                  '영상 분석 기능 2회 체험 가능',
                  '계정당 1회 지급',
                ]}
                featureIcon={<Check aria-hidden size={16} strokeWidth={2.5} className="shrink-0 text-emerald-400" />}
                action={{ label: plan.membershipState === 'BETA' ? '이용 중' : 'Beta 플랜', disabled: true }}
              />
              <PricingPlanCard
                plan="Pro"
                price={monthlyPriceLabel(plan.catalog.proMonthly)}
                highlighted
                actionNotice={gift?.periodLabel}
                description="Pro 구독은 추가금 없는 무제한 이용 가능"
                features={[
                  '유튜브, 인스타, 틱톡 - 영상 분석 기능 무제한 제공',
                  '기획 인사이트 기능 무제한 제공',
                  'AI와 이어나갈 수 있는 기획 프롬포트 제공',
                  '영상 분석 내용을 정리한 기획 리포트 제공',
                  '신규 기능 및 AI 모델 얼리 엑세스',
                  '클라우드 자동 백업',
                ]}
                featureIcon={<Check aria-hidden size={16} strokeWidth={2.5} className="shrink-0 text-emerald-400" />}
                action={{
                  label: proActionLabel,
                  disabled: checkoutBlocked
                    || !plan.purchaseEnabled
                    || checkoutMutation.isPending,
                  onClick: purchasePro,
                }}
              />
            </div>

            {checkoutMutation.isError ? (
              <p role="alert" className="font-13-md text-white/80">
                {formatTossCheckoutError(checkoutMutation.error)}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  )
}
