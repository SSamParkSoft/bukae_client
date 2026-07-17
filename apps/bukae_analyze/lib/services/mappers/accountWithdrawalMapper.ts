import type { AccountWithdrawalCheckDto } from '@/lib/types/api/accountWithdrawal'
import type {
  AccountWithdrawalBlockerCode,
  AccountWithdrawalCheck,
} from '@/lib/types/domain/accountWithdrawal'

const BLOCKER_CODES = new Set<AccountWithdrawalBlockerCode>([
  'ACTIVE_SUBSCRIPTION',
  'REFUND_IN_PROGRESS',
  'PAYMENT_IN_PROGRESS',
  'PROJECT_IN_PROGRESS',
  'CREDIT_RESERVATION_IN_PROGRESS',
])

export function mapAccountWithdrawalCheck(
  dto: AccountWithdrawalCheckDto,
): AccountWithdrawalCheck {
  return {
    allowed: dto.allowed,
    code: dto.code,
    blockers: dto.blockers.map((blocker) => ({
      code: BLOCKER_CODES.has(blocker.code as AccountWithdrawalBlockerCode)
        ? blocker.code as AccountWithdrawalBlockerCode
        : 'UNKNOWN',
      message: BLOCKER_CODES.has(blocker.code as AccountWithdrawalBlockerCode)
        ? blocker.message
        : '계정 상태를 확인해 주세요.',
    })),
  }
}
