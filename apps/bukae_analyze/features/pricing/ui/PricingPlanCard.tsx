import type { ReactNode } from 'react'
import styles from './PricingPlanCard.module.css'

interface PricingPlanAction {
  label: string
  disabled?: boolean
  onClick?: () => void
}

export interface PricingPlanCardProps {
  plan: string
  price: string
  priceDetail?: string
  features: string[]
  featureIcon?: ReactNode
  action: PricingPlanAction | string
  actionNotice?: string
  actionNoticeIcon?: ReactNode
  description?: string
  badge?: string
  highlighted?: boolean
}

export function PricingPlanCard({
  plan,
  price,
  priceDetail,
  features,
  featureIcon,
  action,
  actionNotice,
  actionNoticeIcon,
  description,
  badge,
  highlighted = false,
}: PricingPlanCardProps) {
  const actionViewModel = typeof action === 'string' ? { label: action, disabled: true } : action

  return (
    <article
      className={`flex h-full flex-col rounded-3xl border p-6 shadow-[0_16px_48px_rgba(0,0,0,0.18)] backdrop-blur-sm ${
        highlighted
          ? `${styles.proCard} text-white`
          : 'border-white/10 bg-white/[0.05] text-white'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 className="font-20-md">{plan}</h2>
        {badge || highlighted ? (
          <div className="flex shrink-0 items-center gap-3">
            {badge ? (
              <span className="rounded-full border border-highlight/30 bg-highlight/15 px-3 py-1 font-12-md text-highlight">{badge}</span>
            ) : null}
            {highlighted ? (
              <svg aria-hidden="true" focusable="false" viewBox="0 0 32 32" className={styles.sparkle}>
                <path fill="currentColor" d="M16 0C14.7 12.7 12.7 14.7 0 16c12.7 1.3 14.7 3.3 16 16 1.3-12.7 3.3-14.7 16-16C19.3 14.7 17.3 12.7 16 0Z" />
              </svg>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-6 flex items-baseline gap-3">
        <p className="font-fluid-28-md">{price}</p>
        {priceDetail ? <span className="font-14-md text-white/65">{priceDetail}</span> : null}
      </div>
      {description ? (
        <p className="mt-2 font-14-rg leading-6 text-white/65">
          {description}
        </p>
      ) : null}

      <ul className="mt-6 flex-1 space-y-3 font-14-rg text-white/75">
        {features.map((feature) => (
          <li key={feature} className={featureIcon ? 'flex items-center gap-2' : undefined}>
            {featureIcon}
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {actionNotice ? (
        <p className="mt-6 flex items-center justify-center gap-1.5 text-center font-14-md leading-5 text-white">
          {actionNoticeIcon}
          {actionNoticeIcon ? <span>{actionNotice}</span> : actionNotice}
        </p>
      ) : null}

      <button
        type="button"
        disabled={actionViewModel.disabled}
        onClick={actionViewModel.onClick}
        className={`${actionNotice ? 'mt-3' : 'mt-8'} inline-flex h-11 w-full items-center justify-center rounded-full px-5 font-14-md transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          highlighted
            ? `${styles.proAction} text-brand`
            : 'border border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/10'
        }`}
      >
        {actionViewModel.label}
      </button>
    </article>
  )
}
