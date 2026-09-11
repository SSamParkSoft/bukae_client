import type {
  CreditAccount,
  CreditProduct,
  MembershipState,
  SubscriptionStatus,
} from '@/lib/types/domain'

export type CreditAccountState =
  | 'BETA_OR_NO_CURRENT'
  | 'PRO_ACTIVE'
  | 'PRO_CANCEL_SCHEDULED'
  | 'PRO_RESTRICTED'

export interface AccountActionViewModel {
  href: string
  label: string
}

export interface ProductViewModel {
  productCode: CreditProduct['productCode']
  priceLabel: string
  creditLabel: string
  termLabel: string
  monthlyEquivalentLabel: string | null
  discountLabel: string | null
  creditValidityLabel: string
}

export interface CreditAccountViewModel {
  accountState: CreditAccountState
  planLabel: CreditAccount['planName']
  membershipState: MembershipState
  purchaseEnabled: boolean
  betaInitialCreditsLabel: string
  balanceLabel: string
  balanceBreakdown: {
    beta: string
    proPlan: string
    topUp: string
  }
  nearestExpiryLabel: string | null
  subscriptionTitle: string
  subscriptionDescription: string
  currentPeriodLabel: string | null
  subscriptionAction: AccountActionViewModel | null
  topUpAction: AccountActionViewModel | null
  topUpEnabled: boolean
  topUpAvailabilityLabel: 'Pro 전용' | '충전 준비 중'
  products: {
    monthly: ProductViewModel
    sixMonth: ProductViewModel
  }
  topUp: {
    priceLabel: string
    creditLabel: string
    expiryLabel?: string | null
  }
}

function formatKrw(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`
}

function formatLocalDate(value: string | null): string | null {
  if (!value) return null
  return value.slice(0, 10).replaceAll('-', '.')
}

function accountState(
  membershipState: MembershipState,
  status: SubscriptionStatus | undefined
): CreditAccountState {
  if (membershipState === 'BETA') return 'BETA_OR_NO_CURRENT'
  if (membershipState === 'RECOVERY_PENDING') return 'PRO_RESTRICTED'

  switch (status) {
    case 'CANCEL_SCHEDULED':
      return 'PRO_CANCEL_SCHEDULED'
    case undefined:
    case 'ACTIVE':
    case 'REFUND_PENDING':
    case 'REVIEW_REQUIRED':
    case 'ENDED':
    case 'REFUNDED':
      return 'PRO_ACTIVE'
  }
}

function formatCreditValidity(period: string): string {
  if (period === 'P1M') return '매 회차 종료 시 소멸 · 이월 없음'
  const match = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?$/.exec(period)
  if (!match) return period
  const [, years, months, days] = match
  const parts = [
    years ? `${years}년` : null,
    months ? `${months}개월` : null,
    days ? `${days}일` : null,
  ].filter(Boolean)
  return parts.length ? `지급 후 ${parts.join(' ')}` : period
}

function formatTopUpExpiry(period: string | undefined): string | null {
  if (!period) return null
  const match = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?$/.exec(period)
  if (!match) return null
  const [, years, months, days] = match
  const parts = [
    years ? `${years}년` : null,
    months ? `${months}개월` : null,
    days ? `${days}일` : null,
  ].filter(Boolean)
  if (!parts.length) return null
  const monthEndNote = period === 'P1M' ? ' 다음 달 같은 날짜가 없으면 말일 기준.' : ''
  return `결제일 기준 ${parts.join(' ')} 후 소멸 · 이월되지 않아요.${monthEndNote}`
}

function productViewModel(
  product: CreditProduct,
  discountLabel: string | null = null
): ProductViewModel {
  const isSixMonth = product.periodCount > 1
  return {
    productCode: product.productCode,
    priceLabel: `${formatKrw(product.priceKrw)}${isSixMonth ? ' 일시 결제' : ''}`,
    creditLabel: `매월 ${product.monthlyCredits.toLocaleString('ko-KR')} 크레딧`,
    termLabel: `${product.termMonths}개월`,
    monthlyEquivalentLabel: isSixMonth
      ? `월 환산 ${formatKrw(Math.floor(product.priceKrw / product.periodCount))}`
      : null,
    discountLabel,
    creditValidityLabel: formatCreditValidity(product.creditValidity),
  }
}

export function createCreditAccountViewModel(account: CreditAccount): CreditAccountViewModel {
  const state = accountState(account.membershipState, account.currentSubscription?.status)
  const subscriptionEnd = formatLocalDate(
    account.currentSubscription?.cancellationEffectiveAt
      ?? account.currentSubscription?.serviceEndAt
      ?? null
  )
  const subscriptionDescription = state === 'PRO_CANCEL_SCHEDULED' && subscriptionEnd
    ? `${subscriptionEnd}까지 Pro 이용과 크레딧 충전 자격이 유지돼요. 이후 구독이 종료돼요.`
    : state === 'PRO_ACTIVE' && subscriptionEnd
      ? `${subscriptionEnd}까지 Pro를 이용할 수 있어요.`
      : state === 'PRO_RESTRICTED'
        ? '구독 상태를 확인하고 있어요.'
        : 'Pro 구독으로 매월 크레딧을 받을 수 있어요.'
  const currentPeriod = account.currentSubscription?.currentPeriod
  const currentPeriodLabel = currentPeriod
    ? `${currentPeriod.periodIndex}회차 · ${formatLocalDate(currentPeriod.periodStartAt)} ~ ${formatLocalDate(currentPeriod.periodEndAt)}`
    : null
  const availableBucketBalance = (bucket: CreditAccount['bucketTotals']['beta']) => (
    bucket.available
  ).toLocaleString('ko-KR')
  const monthlyPriceForSixMonthTerm = account.catalog.proMonthly.priceKrw
    * account.catalog.proSixMonth.periodCount
  const discountRate = monthlyPriceForSixMonthTerm > 0
    ? Math.round((1 - account.catalog.proSixMonth.priceKrw / monthlyPriceForSixMonthTerm) * 100)
    : 0
  const topUpEnabled = account.membershipState === 'PRO'
    && (state === 'PRO_ACTIVE' || state === 'PRO_CANCEL_SCHEDULED')
    && account.purchaseEnabled
    && account.topUpEligibility.eligible
  return {
    accountState: state,
    planLabel: account.planName,
    membershipState: account.membershipState,
    purchaseEnabled: account.purchaseEnabled,
    betaInitialCreditsLabel: account.catalog.beta.initialCredits.toLocaleString('ko-KR'),
    balanceLabel: account.balance.toLocaleString('ko-KR'),
    balanceBreakdown: {
      beta: availableBucketBalance(account.bucketTotals.beta),
      proPlan: availableBucketBalance(account.bucketTotals.proPlan),
      topUp: availableBucketBalance(account.bucketTotals.topUp),
    },
    nearestExpiryLabel: formatLocalDate(account.nearestExpiry),
    subscriptionTitle: account.currentSubscription?.productCode === 'PRO_MONTHLY'
      ? 'Pro 월간'
      : account.currentSubscription?.productCode === 'PRO_SIX_MONTH'
        ? 'Pro 6개월'
        : 'Beta',
    subscriptionDescription,
    currentPeriodLabel,
    subscriptionAction: account.membershipState === 'BETA' && account.purchaseEnabled
      ? { href: '/pricing', label: 'Pro 구독하기' }
      : null,
    topUpAction: null,
    topUpEnabled,
    topUpAvailabilityLabel: account.membershipState === 'PRO' ? '충전 준비 중' : 'Pro 전용',
    products: {
      monthly: productViewModel(account.catalog.proMonthly),
      sixMonth: productViewModel(
        account.catalog.proSixMonth,
        discountRate > 0 ? `월간 대비 ${discountRate}% 할인` : null
      ),
    },
    topUp: {
      priceLabel: formatKrw(account.catalog.topUp.priceKrw),
      creditLabel: `${account.catalog.topUp.credits.toLocaleString('ko-KR')} 크레딧`,
      expiryLabel: formatTopUpExpiry(account.catalog.topUp.creditValidity),
    },
  }
}
