interface ServicePassCardProps {
  priceLabel: string
  expiryLabel?: string | null
  enabled?: boolean
  isPending?: boolean
  onPurchase?: () => void
}

export function ServicePassCard({
  priceLabel,
  expiryLabel,
  enabled = false,
  isPending = false,
  onPurchase,
}: ServicePassCardProps) {
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-13-md text-white/50">횟수 단위 결제</p>
        <p className="mt-2 font-20-md text-white">{priceLabel} · 23회 이용</p>
        {expiryLabel ? <p className="mt-2 font-12-rg text-white/45">{expiryLabel}</p> : null}
      </div>
      {enabled ? (
        <button
          type="button"
          disabled={isPending}
          onClick={onPurchase}
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-highlight px-5 font-14-md text-brand shadow-[var(--shadow-feedback-button)] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? '결제 처리 중' : '이용권 구매'}
        </button>
      ) : (
        <span className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-5 font-14-md text-white/70">
          결제 준비 중
        </span>
      )}
    </article>
  )
}
