import { apiFetch } from './apiClient'
import { throwServiceResponseError } from './apiError'
import { API_ENDPOINTS } from './endpoints'
import { CreditQuoteSchema, CreditSummarySchema } from '@/lib/types/api/credit'
import type { CreditQuote, CreditQuoteRequest, CreditSummary } from '@/lib/types/domain'
import { mapCreditQuote, mapCreditSummary } from '@/lib/services/mappers/creditMapper'

export async function getCreditSummary(): Promise<CreditSummary> {
  const res = await apiFetch(API_ENDPOINTS.credits.summary)
  await throwServiceResponseError(res, '크레딧 조회 실패')
  return mapCreditSummary(CreditSummarySchema.parse(await res.json()))
}

export async function getCreditQuote(request: CreditQuoteRequest): Promise<CreditQuote> {
  if (request.operation === 'GENERATION' && request.durationSec === undefined) {
    throw new RangeError('촬영가이드 생성 견적에는 영상 길이가 필요합니다.')
  }

  if (request.durationSec !== undefined && (
    !Number.isFinite(request.durationSec) ||
    request.durationSec <= 0 ||
    request.durationSec > 180
  )) {
    throw new RangeError('영상 길이는 0초보다 크고 180초 이하여야 합니다.')
  }

  const params = new URLSearchParams({ operation: request.operation })
  if (request.durationSec !== undefined) {
    params.set('durationSec', String(request.durationSec))
  }
  const res = await apiFetch(`${API_ENDPOINTS.credits.quote}?${params.toString()}`)
  await throwServiceResponseError(res, '예상 크레딧 조회 실패')
  return mapCreditQuote(CreditQuoteSchema.parse(await res.json()))
}
