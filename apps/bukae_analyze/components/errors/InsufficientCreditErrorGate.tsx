'use client'

import { Coins, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useRef, type ReactNode } from 'react'
import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import type { ResolvedAppError } from '@/lib/errors/appError'

interface InsufficientCreditErrorGateProps {
  error: ResolvedAppError | null
  children: ReactNode
  fallback?: ReactNode
  onDismiss?: () => void
}

export function InsufficientCreditErrorGate({
  error,
  children,
  fallback,
  onDismiss,
}: InsufficientCreditErrorGateProps) {
  const router = useRouter()
  const open = error?.kind === 'insufficient_credit'
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const closeToHome = useCallback(() => {
    onDismiss?.()
    router.replace('/')
  }, [onDismiss, router])
  const dismiss = onDismiss ?? closeToHome
  const dialogRef = useDialogFocus({
    open,
    onClose: dismiss,
    returnFocusRef,
  })

  return (
    <>
      <div
        data-testid="insufficient-credit-background"
        className="contents"
        aria-hidden={open || undefined}
        inert={open}
      >
        {error && !open ? fallback ?? children : children}
      </div>
      {open ? (
        <div
          data-testid="insufficient-credit-backdrop"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 px-6 py-6 backdrop-blur-[4px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) dismiss()
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="insufficient-credit-dialog-title"
            className="relative w-full max-w-[480px] rounded-2xl border border-white/10 bg-brand p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
          >
            <button
              type="button"
              aria-label="크레딧 부족 안내 닫기"
              onClick={dismiss}
              className="absolute right-5 top-5 rounded-full p-1.5 text-white/55 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            >
              <X className="size-5" aria-hidden />
            </button>

            <div className="flex size-12 items-center justify-center rounded-full border border-highlight/25 bg-highlight/10 text-highlight">
              <Coins className="size-6" aria-hidden />
            </div>
            <h2 id="insufficient-credit-dialog-title" className="mt-5 font-24-md text-white">
              크레딧이 부족해요
            </h2>
            <p className="mt-3 font-14-rg leading-6 text-white/60">
              작업을 계속하려면 크레딧이 필요합니다. 크레딧을 구매한 뒤 다시 시작해 주세요.
            </p>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeToHome}
                className="inline-flex h-11 items-center justify-center rounded-[8px] border border-white/15 bg-white/5 px-5 font-14-md text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
              >
                처음으로
              </button>
              <Link
                href="/pricing"
                className="inline-flex h-11 items-center justify-center rounded-[8px] bg-highlight px-5 font-14-md text-brand hover:bg-highlight/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
              >
                크레딧 구매하기
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
