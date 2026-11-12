'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useRef, type ReactNode } from 'react'
import { ProFeatureDialog } from '@/features/plan/ui/ProFeatureDialog'
import type { ResolvedAppError } from '@/lib/errors/appError'

interface PlanAccessErrorGateProps {
  error: ResolvedAppError | null
  children: ReactNode
  fallback?: ReactNode
  onDismiss?: () => void
}

export function PlanAccessErrorGate({ error, children, fallback, onDismiss }: PlanAccessErrorGateProps) {
  const router = useRouter()
  const open = error?.kind === 'beta_trial_exhausted' || error?.kind === 'pro_subscription_required'
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const closeToHome = useCallback(() => {
    onDismiss?.()
    router.replace('/')
  }, [onDismiss, router])
  const dismiss = onDismiss ?? closeToHome

  return (
    <>
      <div className="contents" aria-hidden={open || undefined} inert={open}>
        {error && !open ? fallback ?? children : children}
      </div>
      <ProFeatureDialog open={open} title={error?.title ?? ''} onClose={dismiss} returnFocusRef={returnFocusRef} layerClassName="z-[120]" dismissOnBackdrop />
    </>
  )
}
