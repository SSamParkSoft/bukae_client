interface TopUpCardProps {
  priceLabel: string
  creditLabel: string
  availabilityLabel: 'Pro 전용' | '충전 준비 중'
  enabled?: boolean
  isPending?: boolean
  onPurchase?: () => void
}

export function TopUpCard({
  priceLabel,
  creditLabel,
  availabilityLabel,
  enabled = false,
  isPending = false,
  onPurchase,
}: TopUpCardProps) {
  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-13-md text-white/50">추가 크레딧</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-20-md text-white">{priceLabel}</p>
          <p className="font-14-md text-highlight">{creditLabel}</p>
        </div>
        <p className="mt-2 font-13-rg text-white/50">추가 크레딧 구매</p>
      </div>
      {enabled ? (
        <button
          type="button"
          disabled={isPending}
          onClick={onPurchase}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-highlight px-5 font-14-md text-brand shadow-[var(--shadow-feedback-button)] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? '결제 처리 중' : '크레딧 충전하기'}
        </button>
      ) : (
        <span className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-5 font-14-md text-white/70">
          {availabilityLabel}
        </span>
      )}
    </article>
  )
}
