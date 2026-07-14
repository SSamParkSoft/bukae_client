import { CreditAccountSchema } from '@/lib/types/api/credit'
import type { CreditAccount } from '@/lib/types/domain'
import { mapCreditAccount } from '@/lib/services/mappers/creditAccountMapper'
import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'

export async function getCreditAccount(): Promise<CreditAccount> {
  const res = await apiFetch(API_ENDPOINTS.credits.account)
  await throwServiceResponseError(res, '크레딧 계정 조회 실패')
  return mapCreditAccount(CreditAccountSchema.parse(await res.json()))
}
