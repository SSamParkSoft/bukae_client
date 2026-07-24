import type { ProductViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

function ProductCard({ title, product }: { title: string; product: ProductViewModel }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-16-md text-white">{title}</h4>
        {product.discountLabel ? (
          <span className="rounded-full bg-highlight/15 px-3 py-1 font-12-md text-highlight">
            {product.discountLabel}
          </span>
        ) : null}
      </div>
      <p className="mt-5 font-20-md text-white">{product.priceLabel}</p>
      {product.monthlyEquivalentLabel ? (
        <p className="mt-1 font-13-md text-highlight">{product.monthlyEquivalentLabel}</p>
      ) : null}
      <div className="mt-4 space-y-1 font-13-rg text-white/55">
        <p>{product.creditLabel}</p>
        <p>{product.creditValidityLabel}</p>
      </div>
      <button
        type="button"
        disabled
        className="mt-5 inline-flex h-10 w-full cursor-not-allowed items-center justify-center rounded-full bg-white/[0.06] px-4 font-14-md text-white/35"
      >
        결제 준비 중
      </button>
    </article>
  )
}

export function ProductCards({
  monthly,
  sixMonth,
}: {
  monthly: ProductViewModel
  sixMonth: ProductViewModel
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <ProductCard title="Pro 월간" product={monthly} />
      <ProductCard title="Pro 6개월" product={sixMonth} />
    </div>
  )
}

