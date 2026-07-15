interface PricingPlanAction {
  label: string
  disabled?: boolean
  onClick?: () => void
}

export interface PricingPlanCardProps {
  plan: string
  price: string
  features: string[]
  action: PricingPlanAction | string
  description?: string
  badge?: string
  highlighted?: boolean
}

export function PricingPlanCard({
  plan,
  price,
  features,
  action,
  description,
  badge,
  highlighted = false,
}: PricingPlanCardProps) {
  const actionViewModel = typeof action === 'string' ? { label: action, disabled: true } : action

  return (
    <article
      className={`flex h-full flex-col rounded-3xl border p-6 shadow-sm ${
        highlighted
          ? 'border-slate-900 bg-slate-900 text-white'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 className="font-20-md">{plan}</h2>
        {badge ? (
          <span className="rounded-full bg-cyan-100 px-3 py-1 font-12-md text-cyan-800">{badge}</span>
        ) : null}
      </div>

      <p className="mt-6 font-fluid-28-md">{price}</p>
      {description ? (
        <p className={`mt-2 font-14-rg leading-6 ${highlighted ? 'text-white/65' : 'text-slate-500'}`}>
          {description}
        </p>
      ) : null}

      <ul className={`mt-6 flex-1 space-y-3 font-14-rg ${highlighted ? 'text-white/75' : 'text-slate-600'}`}>
        {features.map((feature) => <li key={feature}>{feature}</li>)}
      </ul>

      <button
        type="button"
        disabled={actionViewModel.disabled}
        onClick={actionViewModel.onClick}
        className={`mt-8 inline-flex h-11 w-full items-center justify-center rounded-full px-5 font-14-md transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          highlighted
            ? 'bg-white text-slate-900 hover:bg-white/90'
            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
        }`}
      >
        {actionViewModel.label}
      </button>
    </article>
  )
}
