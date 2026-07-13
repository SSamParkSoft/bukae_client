import type { CreditSummaryDto } from '@/lib/types/api/credit'
import type { CreditSummary } from '@/lib/types/domain'

export function mapCreditSummary(dto: CreditSummaryDto): CreditSummary {
  return {
    balance: dto.balance,
    planName: dto.planName,
  }
}
