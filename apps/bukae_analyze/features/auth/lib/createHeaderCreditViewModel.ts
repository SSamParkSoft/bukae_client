import type { CreditSummary } from '@/lib/types/domain'

export interface HeaderCreditViewModel {
  planLabel: string
  creditsLabel: string
}

export function createHeaderCreditViewModel(
  creditSummary: CreditSummary | null,
  isLoading: boolean
): HeaderCreditViewModel {
  return {
    planLabel: creditSummary?.planName ?? 'beta',
    creditsLabel: isLoading
      ? '불러오는 중'
      : creditSummary
        ? creditSummary.balance.toLocaleString()
        : '-',
  }
}
