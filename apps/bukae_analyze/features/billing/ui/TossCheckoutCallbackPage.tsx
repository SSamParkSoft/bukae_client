'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  confirmBillingAuthorization,
  confirmBillingPayment,
  getBillingCheckoutSession,
} from '@/lib/services/billing'
import type { BillingCheckoutStatus } from '@/lib/types/domain/billing'
import { parseTossCheckoutCallback, safeTossFailureMessage } from '../lib/tossCheckoutCallback'

export interface TossCheckoutCallbackPageProps {
  mode: 'success' | 'fail'
  params: Record<string, string | undefined>
}

type CallbackState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'status'; status: BillingCheckoutStatus }

function invalidateBillingCaches(queryClient: ReturnType<typeof useQueryClient>): Promise<void[]> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['credit-summary'] }),
    queryClient.invalidateQueries({ queryKey: ['credit-account'] }),
    queryClient.invalidateQueries({ queryKey: ['billing-transactions'] }),
    queryClient.invalidateQueries({ queryKey: ['billing-transaction'] }),
  ])
}

function CallbackActions() {
  return (
    <div className="flex gap-3">
      <Link className="rounded-lg border border-white/20 px-4 py-2" href="/">
        처음으로
      </Link>
      <Link className="rounded-lg bg-cyan-200 px-4 py-2 text-slate-950" href="/pricing">
        요금제로 돌아가기
      </Link>
    </div>
  )
}

export function TossCheckoutCallbackPage({ mode, params }: TossCheckoutCallbackPageProps) {
  const queryClient = useQueryClient()
  const checkoutPromiseRef = useRef<Promise<BillingCheckoutStatus> | null>(null)
  const callback = useMemo(
    () => mode === 'success' ? parseTossCheckoutCallback(params) : null,
    [mode, params],
  )
  const [state, setState] = useState<CallbackState>(() => mode === 'fail'
    ? { kind: 'error', message: safeTossFailureMessage(params.code, params.message) }
    : callback ? { kind: 'loading' } : { kind: 'error', message: '결제 확인 정보가 올바르지 않아요.' })

  useEffect(() => {
    if (mode === 'fail') {
      return
    }

    if (!callback) {
      return
    }

    if (!checkoutPromiseRef.current) {
      checkoutPromiseRef.current = (async () => {
        const confirmed = callback.kind === 'BILLING_AUTH'
          ? await confirmBillingAuthorization(callback)
          : await confirmBillingPayment(callback)
        // The callback query is the correlation source of truth. Provider responses may omit IDs.
        const status = await getBillingCheckoutSession(callback.checkoutSessionId)
        await invalidateBillingCaches(queryClient)
        return status.status ?? confirmed.status
      })()
    }

    let active = true
    void checkoutPromiseRef.current.then(
      (status) => {
        if (active) setState({ kind: 'status', status })
      },
      () => {
        if (active) setState({ kind: 'error', message: '결제를 확인하지 못했어요. 잠시 후 다시 확인해 주세요.' })
      },
    )

    return () => {
      active = false
    }
  }, [callback, mode, queryClient])

  if (state.kind === 'loading') {
    return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-8"><p>결제를 확인하고 있어요.</p></main>
  }

  if (state.kind === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8">
        <h1 className="text-2xl font-semibold">결제가 완료되지 않았어요</h1>
        <p className="text-white/70">{state.message}</p>
        <CallbackActions />
      </main>
    )
  }

  const isPaid = state.status === 'PAID'
  const isReview = ['CREATED', 'AUTHENTICATED', 'CONFIRMING', 'REVIEW_REQUIRED'].includes(state.status)
  const isFailed = state.status === 'FAILED' || state.status === 'EXPIRED'
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8">
      <h1 className="text-2xl font-semibold">
        {isPaid ? '결제가 완료됐어요' : isReview ? '결제를 확인하고 있어요' : isFailed ? '결제가 완료되지 않았어요' : '결제 상태를 확인하고 있어요'}
      </h1>
      <p className="text-white/70">
        {isReview
          ? '결제내역에서 상태를 다시 확인해 주세요.'
          : isFailed
            ? '결제 상태를 확인한 뒤 다시 시도해 주세요.'
          : isPaid
            ? '결제내역과 크레딧을 갱신했어요.'
            : '결제 상태를 다시 확인해 주세요.'}
      </p>
      <CallbackActions />
    </main>
  )
}
