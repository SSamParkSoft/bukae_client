import type { CreditQuoteDto, CreditSummaryDto } from '@/lib/types/api/credit'
import type { CreditQuote, CreditSummary } from '@/lib/types/domain'

export function mapCreditSummary(dto: CreditSummaryDto): CreditSummary {
  return {
    balance: dto.balance,
    planName: dto.planName,
    membershipState: dto.membershipState,
  }
}

export function mapCreditQuote(dto: CreditQuoteDto): CreditQuote {
  return {
    operation: dto.operation,
    durationSec: dto.durationSec,
    tier: dto.tier,
    requiredCredits: dto.requiredCredits,
  }
}
