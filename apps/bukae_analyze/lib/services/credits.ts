import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import { CreditSummarySchema } from '@/lib/types/api/credit'
import type { CreditSummary } from '@/lib/types/domain'
import { mapCreditSummary } from '@/lib/services/mappers/creditMapper'

export async function getCreditSummary(): Promise<CreditSummary> {
  const res = await apiFetch(API_ENDPOINTS.credits.summary)
  await throwServiceResponseError(res, '크레딧 조회 실패')
  return mapCreditSummary(CreditSummarySchema.parse(await res.json()))
}
