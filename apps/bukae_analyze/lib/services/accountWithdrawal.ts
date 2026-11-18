import { AccountWithdrawalCheckSchema } from '@/lib/types/api/accountWithdrawal'
import type { AccountWithdrawalCheck } from '@/lib/types/domain/accountWithdrawal'
import { mapAccountWithdrawalCheck } from '@/lib/services/mappers/accountWithdrawalMapper'
import { apiFetch } from './apiClient'
import { ServiceResponseError, throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'

export class AccountWithdrawalConflictError extends ServiceResponseError {
  readonly check: AccountWithdrawalCheck

  constructor(check: AccountWithdrawalCheck) {
    super('회원탈퇴 상태가 변경되었습니다.', 409, JSON.stringify(check))
    this.name = 'AccountWithdrawalConflictError'
    this.check = check
  }
}

export async function getWithdrawalCheck(): Promise<AccountWithdrawalCheck> {
  const res = await apiFetch(API_ENDPOINTS.users.withdrawalCheck)
  await throwServiceResponseError(res, '회원탈퇴 가능 여부 조회 실패')
  return mapAccountWithdrawalCheck(AccountWithdrawalCheckSchema.parse(await res.json()))
}

export async function withdrawAccount(expectedUserId: string): Promise<void> {
  // The API compares this owner with its authenticated principal before withdrawal.
  const res = await apiFetch(API_ENDPOINTS.users.me, {
    method: 'DELETE',
    headers: { 'X-Expected-User-Id': expectedUserId },
  })
  if (res.status === 204) return

  if (res.status === 409) {
    const body = await res.json().catch(() => null)
    const parsed = AccountWithdrawalCheckSchema.safeParse(body)
    if (parsed.success) {
      throw new AccountWithdrawalConflictError(mapAccountWithdrawalCheck(parsed.data))
    }
  }

  await throwServiceResponseError(res, '회원탈퇴 실패')
  throw new ServiceResponseError('회원탈퇴 실패', res.status)
}
