import type {
  CreditAccount,
  CreditProduct,
  SubscriptionStatus,
  TopUpEligibilityReason,
} from '@/lib/types/domain'

export type CreditAccountState =
  | 'BETA_OR_NO_CURRENT'
  | 'PRO_ACTIVE'
  | 'PRO_CANCEL_SCHEDULED'
  | 'PRO_RESTRICTED'

interface AccountActionViewModel {
  enabled: boolean
  label: string
  description: string
}

interface ProductViewModel {
  productCode: CreditProduct['productCode']
  priceLabel: string
  creditLabel: string
  termLabel: string
  monthlyEquivalentLabel: string | null
  creditValidity: string
}

export interface CreditAccountViewModel {
  accountState: CreditAccountState
  planLabel: CreditAccount['planName']
  balanceLabel: string
  nearestExpiryLabel: string | null
  subscriptionDescription: string
  subscriptionAction: AccountActionViewModel
  topUpAction: AccountActionViewModel
  products: {
    monthly: ProductViewModel
    sixMonth: ProductViewModel
  }
  topUp: {
    priceLabel: string
    creditLabel: string
  }
}

function formatKrw(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`
}

function formatLocalDate(value: string | null): string | null {
  if (!value) return null
  return value.slice(0, 10).replaceAll('-', '.')
}

function accountState(status: SubscriptionStatus | undefined): CreditAccountState {
  switch (status) {
    case undefined:
    case 'ENDED':
    case 'REFUNDED':
      return 'BETA_OR_NO_CURRENT'
    case 'ACTIVE':
      return 'PRO_ACTIVE'
    case 'CANCEL_SCHEDULED':
      return 'PRO_CANCEL_SCHEDULED'
    case 'REFUND_PENDING':
    case 'REVIEW_REQUIRED':
      return 'PRO_RESTRICTED'
  }
}

function productViewModel(product: CreditProduct): ProductViewModel {
  const isSixMonth = product.periodCount > 1
  return {
    productCode: product.productCode,
    priceLabel: `${formatKrw(product.priceKrw)}${isSixMonth ? ' 일시 결제' : ''}`,
    creditLabel: `매월 ${product.monthlyCredits.toLocaleString('ko-KR')} 크레딧`,
    termLabel: `${product.termMonths}개월`,
    monthlyEquivalentLabel: isSixMonth
      ? `월 환산 ${formatKrw(Math.floor(product.priceKrw / product.periodCount))}`
      : null,
    creditValidity: product.creditValidity,
  }
}

function topUpDescription(reason: TopUpEligibilityReason): string {
  switch (reason) {
    case 'ELIGIBLE':
      return 'Pro 구독 중에만 추가 크레딧을 구매할 수 있어요.'
    case 'PURCHASE_DISABLED':
      return '결제 기능을 준비하고 있어요.'
    case 'NO_CURRENT_SUBSCRIPTION':
      return 'Pro 구독 후 추가 크레딧을 구매할 수 있어요.'
    case 'SUBSCRIPTION_NOT_ELIGIBLE':
      return '현재 구독 상태에서는 추가 크레딧을 구매할 수 없어요.'
  }
}

export function createCreditAccountViewModel(account: CreditAccount): CreditAccountViewModel {
  const state = accountState(account.currentSubscription?.status)
  const subscriptionEnd = formatLocalDate(
    account.currentSubscription?.cancellationEffectiveAt
      ?? account.currentSubscription?.serviceEndAt
      ?? null
  )
  const subscriptionDescription = state === 'PRO_CANCEL_SCHEDULED' && subscriptionEnd
    ? `${subscriptionEnd}에 Pro 구독이 종료돼요.`
    : state === 'PRO_ACTIVE' && subscriptionEnd
      ? `${subscriptionEnd}까지 Pro를 이용할 수 있어요.`
      : state === 'PRO_RESTRICTED'
        ? '구독 상태를 확인하고 있어요.'
        : 'Pro 구독으로 매월 크레딧을 받을 수 있어요.'
  const topUpEnabled = account.purchaseEnabled && account.topUpEligibility.eligible

  return {
    accountState: state,
    planLabel: account.planName,
    balanceLabel: account.balance.toLocaleString('ko-KR'),
    nearestExpiryLabel: formatLocalDate(account.nearestExpiry),
    subscriptionDescription,
    subscriptionAction: {
      enabled: false,
      label: state === 'BETA_OR_NO_CURRENT' ? 'Pro 구독하기' : 'Pro 구독 중',
      description: account.purchaseEnabled
        ? '구독 결제 연결을 준비하고 있어요.'
        : '결제 기능을 준비하고 있어요.',
    },
    topUpAction: {
      enabled: topUpEnabled,
      label: topUpEnabled ? '크레딧 충전하기' : '크레딧 충전',
      description: topUpDescription(account.topUpEligibility.reason),
    },
    products: {
      monthly: productViewModel(account.catalog.proMonthly),
      sixMonth: productViewModel(account.catalog.proSixMonth),
    },
    topUp: {
      priceLabel: formatKrw(account.catalog.topUp.priceKrw),
      creditLabel: `${account.catalog.topUp.credits.toLocaleString('ko-KR')} 크레딧`,
    },
  }
}
