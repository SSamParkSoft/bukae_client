import { describe, expect, it } from 'vitest'
import { AccountWithdrawalCheckSchema } from '@/lib/types/api/accountWithdrawal'
import { mapAccountWithdrawalCheck } from './accountWithdrawalMapper'

describe('mapAccountWithdrawalCheck', () => {
  it('maps the allowed response without blockers', () => {
    const dto = AccountWithdrawalCheckSchema.parse({
      allowed: true,
      code: 'ACCOUNT_WITHDRAWAL_ALLOWED',
      blockers: [],
    })

    expect(mapAccountWithdrawalCheck(dto)).toEqual(dto)
  })

  it('maps unknown blocker codes to a safe disabled state', () => {
    const dto = AccountWithdrawalCheckSchema.parse({
      allowed: false,
      code: 'ACCOUNT_WITHDRAWAL_BLOCKED',
      blockers: [{ code: 'NEW_BACKEND_BLOCKER', message: 'internal detail' }],
    })

    expect(mapAccountWithdrawalCheck(dto)).toEqual({
      allowed: false,
      code: 'ACCOUNT_WITHDRAWAL_BLOCKED',
      blockers: [{ code: 'UNKNOWN', message: '계정 상태를 확인해 주세요.' }],
    })
  })
})
