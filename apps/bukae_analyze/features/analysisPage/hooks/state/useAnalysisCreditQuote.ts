'use client'

import { useQuery } from '@tanstack/react-query'
import { creditQuoteQueryKey } from '@/lib/services/creditQuery'
import { getCreditQuote } from '@/lib/services/credits'

export function useAnalysisCreditQuote(durationSec?: number) {
  const request = { operation: 'ANALYSIS' as const, durationSec }

  return useQuery({
    queryKey: creditQuoteQueryKey(request),
    queryFn: () => getCreditQuote(request),
    retry: false,
  })
}
