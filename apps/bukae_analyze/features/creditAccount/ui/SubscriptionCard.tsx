import type {
  AccountActionViewModel,
  CreditAccountState,
} from '@/features/creditAccount/lib/createCreditAccountViewModel'
import Link from 'next/link'

interface SubscriptionCardProps {
  state: CreditAccountState
  title: string
  description: string
  currentPeriodLabel: string | null
  action: AccountActionViewModel
  topUpAction: AccountActionViewModel
  topUp: {
    priceLabel: string
    creditLabel: string
  }
}

export function SubscriptionCard({
  state,
  title,
  description,
  currentPeriodLabel,
  action,
  topUpAction,
  topUp,
}: SubscriptionCardProps) {
  const statusLabel = state === 'PRO_CANCEL_SCHEDULED'
    ? '해지 예약'
    : state === 'PRO_ACTIVE'
      ? '이용 중'
      : state === 'PRO_RESTRICTED'
        ? '확인 중'
        : '무료 플랜'

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-13-md text-white/50">현재 플랜</p>
          <h3 className="mt-2 font-20-md text-white">{title}</h3>
        </div>
        <span className="rounded-full border border-highlight/30 bg-highlight/10 px-3 py-1 font-12-md text-highlight">
          {statusLabel}
        </span>
      </div>

      <p className="mt-4 font-14-rg leading-6 text-white/65">{description}</p>
      {currentPeriodLabel ? (
        <p className="mt-2 font-13-md text-white/45">{currentPeriodLabel}</p>
      ) : null}

      {state === 'BETA_OR_NO_CURRENT' ? (
        <Link
          href="/pricing"
          className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-highlight px-4 font-14-md text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          {action.label}
        </Link>
      ) : (
        <button
          type="button"
          disabled
          className="mt-5 inline-flex h-10 w-full cursor-not-allowed items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-4 font-14-md text-white/35"
        >
          {action.label}
        </button>
      )}
      {action.description ? (
        <p className="mt-2 text-center font-12-rg text-white/35">{action.description}</p>
      ) : null}

      {state === 'BETA_OR_NO_CURRENT' ? (
        <Link
          href="/pricing"
          className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-4 font-14-md text-white/70 transition-colors hover:border-highlight/50 hover:bg-white/10 hover:text-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
        >
          크레딧 충전하기
        </Link>
      ) : (
        <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-13-md text-white/50">추가 크레딧</p>
              <p className="mt-1 font-14-md text-highlight">{topUp.creditLabel}</p>
            </div>
            <p className="font-16-md text-white">{topUp.priceLabel}</p>
          </div>
          <button
            type="button"
            disabled={!topUpAction.enabled}
            className="mt-3 inline-flex h-10 w-full cursor-not-allowed items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-4 font-14-md text-white/35 disabled:cursor-not-allowed"
          >
            크레딧 충전하기
          </button>
          {topUpAction.description ? (
            <p className="mt-2 text-center font-12-rg text-white/35">{topUpAction.description}</p>
          ) : null}
        </div>
      )}
    </article>
  )
}
