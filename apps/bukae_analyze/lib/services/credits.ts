import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import { CreditSummarySchema, type CreditSummaryDto } from '@/lib/types/api/credit'

export async function getCreditSummary(): Promise<CreditSummaryDto> {
  const res = await apiFetch(API_ENDPOINTS.credits.summary)
  await throwServiceResponseError(res, '크레딧 조회 실패')
  return CreditSummarySchema.parse(await res.json())
}
