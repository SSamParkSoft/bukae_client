import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import {
  CREDIT_ACCOUNT_QUERY_KEY,
  CREDIT_SUMMARY_QUERY_KEY,
  invalidateAccountRecoveryCaches,
  invalidateCreditCaches,
} from './creditQuery'

describe('credit query invalidation', () => {
  it('invalidates both credit query families', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateCreditCaches(queryClient)

    expect(invalidate).toHaveBeenNthCalledWith(1, { queryKey: CREDIT_SUMMARY_QUERY_KEY })
    expect(invalidate).toHaveBeenNthCalledWith(2, { queryKey: CREDIT_ACCOUNT_QUERY_KEY })
  })

  it('also invalidates billing subscription queries for recovery', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')

    await invalidateAccountRecoveryCaches(queryClient)

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['billing-subscription'] })
  })
})
