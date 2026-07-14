import type { AccountActionViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

interface TopUpCardProps {
  priceLabel: string
  creditLabel: string
  action: AccountActionViewModel
}

export function TopUpCard({ priceLabel, creditLabel, action }: TopUpCardProps) {
  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-13-md text-white/50">추가 크레딧</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-20-md text-white">{priceLabel}</p>
          <p className="font-14-md text-highlight">{creditLabel}</p>
        </div>
        <p className="mt-2 font-13-rg text-white/50">{action.description}</p>
      </div>
      <button
        type="button"
        disabled
        className="inline-flex h-10 shrink-0 cursor-not-allowed items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-5 font-14-md text-white/35"
      >
        {action.label}
      </button>
    </article>
  )
}

