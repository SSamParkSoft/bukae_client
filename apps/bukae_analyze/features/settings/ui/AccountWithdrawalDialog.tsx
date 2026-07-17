'use client'

import { useDialogFocus } from '@/features/settings/hooks/useDialogFocus'
import { useAccountWithdrawal } from '@/features/settings/hooks/useAccountWithdrawal'
import type { RefObject } from 'react'

export interface AccountWithdrawalDialogProps {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  onWithdrawn?: () => void
}

export function AccountWithdrawalDialog({
  open,
  onClose,
  returnFocusRef,
  onWithdrawn = onClose,
}: AccountWithdrawalDialogProps) {
  const dialogRef = useDialogFocus({ open, onClose, returnFocusRef })
  const withdrawal = useAccountWithdrawal(open)
  const latestCheck = withdrawal.latestCheck ?? withdrawal.check
  const blocked = latestCheck ? !latestCheck.allowed || latestCheck.blockers.length > 0 : false
  const submitError = Boolean(withdrawal.submitError && !blocked)

  if (!open) return null

  const submit = async () => {
    if (withdrawal.isSubmitting || withdrawal.isPending || withdrawal.isError || blocked) return
    await withdrawal.submit()
    onWithdrawn()
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 px-6 py-6 backdrop-blur-[4px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !withdrawal.isSubmitting) onClose()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-withdrawal-dialog-title"
        className="w-full max-w-[520px] rounded-2xl border border-red-300/20 bg-brand p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <p className="font-13-md text-red-200/75">계정 관리</p>
        <h2 id="account-withdrawal-dialog-title" className="mt-2 font-24-md text-white">회원탈퇴</h2>
        <div className="mt-5 space-y-3 rounded-xl border border-red-300/20 bg-red-500/10 p-4 font-14-rg leading-6 text-red-50/85">
          <p>프로젝트와 분석 결과가 삭제되며 복구할 수 없습니다.</p>
          <p>남은 크레딧은 종료되고 현금으로 교환되지 않습니다.</p>
          <p>결제 및 환불 법정 보존 기록은 별도로 보관될 수 있습니다.</p>
        </div>

        <div className="mt-5 min-h-20" aria-live="polite">
          {withdrawal.isPending ? (
            <p className="font-14-md text-white/65">탈퇴 가능 여부를 확인하는 중입니다.</p>
          ) : withdrawal.isError && !latestCheck ? (
            <div className="rounded-xl border border-red-300/20 bg-red-500/10 p-4">
              <p className="font-14-md text-red-100">계정 상태를 확인하지 못했습니다.</p>
              <button
                type="button"
                onClick={() => { void withdrawal.refetch() }}
                className="mt-3 rounded-full border border-red-200/30 px-4 py-2 font-13-md text-red-50 hover:bg-red-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
              >
                다시 시도
              </button>
            </div>
          ) : submitError ? (
            <div className="rounded-xl border border-red-300/20 bg-red-500/10 p-4">
              <p className="font-14-md text-red-100">회원탈퇴 요청을 완료하지 못했습니다.</p>
              <button
                type="button"
                onClick={withdrawal.resetSubmit}
                className="mt-3 rounded-full border border-red-200/30 px-4 py-2 font-13-md text-red-50 hover:bg-red-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
              >
                다시 시도
              </button>
            </div>
          ) : blocked ? (
            <div className="rounded-xl border border-yellow-200/20 bg-yellow-300/10 p-4">
              <p className="font-14-md text-yellow-50">현재는 회원탈퇴를 진행할 수 없습니다.</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 font-13-rg text-yellow-50/75">
                {latestCheck?.blockers.map((blocker, index) => (
                  <li key={`${blocker.code}-${index}`}>{blocker.message}</li>
                ))}
              </ul>
            </div>
          ) : latestCheck ? (
            <p className="font-14-md text-white/75">현재 회원탈퇴를 진행할 수 있습니다.</p>
          ) : null}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={withdrawal.isSubmitting}
            className="inline-flex h-10 items-center justify-center rounded-full border border-white/15 px-5 font-14-md text-white/70 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-wait disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => { void submit().catch(() => undefined) }}
            disabled={withdrawal.isPending || withdrawal.isError || submitError || blocked || withdrawal.isSubmitting || !latestCheck}
            className="inline-flex h-10 items-center justify-center rounded-full bg-red-400/80 px-5 font-14-md text-white transition-colors hover:bg-red-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {withdrawal.isSubmitting ? '탈퇴 처리 중' : '회원탈퇴'}
          </button>
        </div>
      </section>
    </div>
  )
}
