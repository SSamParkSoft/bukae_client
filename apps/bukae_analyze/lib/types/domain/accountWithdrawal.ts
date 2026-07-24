export type AccountWithdrawalBlockerCode =
  | 'ACTIVE_SUBSCRIPTION'
  | 'REFUND_IN_PROGRESS'
  | 'PAYMENT_IN_PROGRESS'
  | 'PROJECT_IN_PROGRESS'
  | 'CREDIT_RESERVATION_IN_PROGRESS'
  | 'UNKNOWN'

export interface AccountWithdrawalBlocker {
  code: AccountWithdrawalBlockerCode
  message: string
}

export interface AccountWithdrawalCheck {
  allowed: boolean
  code: 'ACCOUNT_WITHDRAWAL_ALLOWED' | 'ACCOUNT_WITHDRAWAL_BLOCKED'
  blockers: AccountWithdrawalBlocker[]
}
