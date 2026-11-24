import Link from 'next/link'

export type PlanCardState = 'BETA' | 'PRO' | 'PRO_CANCEL_SCHEDULED' | 'RECOVERY_PENDING'

interface PlanCardProps {
  state: PlanCardState
  title: string
  description: string
  servicePeriodLabel?: string | null
  giftPeriodLabel?: string | null
  action?: { href: string; label: string } | null
  nextBillingLabel?: string | null
  paymentMethodLabel?: string | null
  statusLabel?: string
}

export function PlanCard({
  state,
  title,
  description,
  servicePeriodLabel = null,
  giftPeriodLabel = null,
  action = null,
  nextBillingLabel = null,
  paymentMethodLabel = null,
  statusLabel,
}: PlanCardProps) {
  const fallbackStatusLabel = state === 'PRO_CANCEL_SCHEDULED'
    ? '해지 예약'
    : state === 'PRO'
      ? '이용 중'
      : state === 'RECOVERY_PENDING'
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
          {statusLabel ?? fallbackStatusLabel}
        </span>
      </div>
      <p className="mt-4 font-14-rg leading-6 text-white/65">{description}</p>
      {servicePeriodLabel ? <p className="mt-2 font-13-md text-white/45">{servicePeriodLabel}</p> : null}
      {giftPeriodLabel ? <p className="mt-2 font-13-md text-white/45">{giftPeriodLabel}</p> : null}
      {nextBillingLabel ? <p className="mt-2 font-13-md text-white/45">{nextBillingLabel}</p> : null}
      {paymentMethodLabel ? <p className="mt-2 font-13-md text-white/45">{paymentMethodLabel}</p> : null}
      {action ? (
        <Link href={action.href} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-highlight px-4 font-14-md text-brand shadow-[var(--shadow-feedback-button)] transition-all hover:scale-[1.02] hover:bg-white hover:shadow-[var(--shadow-feedback-button-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight">
          {action.label}
        </Link>
      ) : null}
    </article>
  )
}
