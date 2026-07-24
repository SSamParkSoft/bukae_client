import type { CreditAccountViewModel } from '@/features/creditAccount/lib/createCreditAccountViewModel'

type CreditBalanceCardProps = Pick<
  CreditAccountViewModel,
  'balanceLabel' | 'balanceBreakdown' | 'nearestExpiryLabel'
>

export function CreditBalanceCard({
  balanceLabel,
  balanceBreakdown,
  nearestExpiryLabel,
}: CreditBalanceCardProps) {
  const breakdown = [
    ['Beta 크레딧', balanceBreakdown.beta],
    ['Pro 크레딧', balanceBreakdown.proPlan],
    ['충전 크레딧', balanceBreakdown.topUp],
  ] as const

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
      <p className="font-13-md text-white/50">보유 크레딧</p>
      <p className="mt-2 font-fluid-28-md text-white">{balanceLabel}</p>

      <dl className="mt-6 space-y-2 border-t border-white/10 pt-4">
        {breakdown.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4">
            <dt className="font-13-md text-white/50">{label}</dt>
            <dd className="font-14-md text-white/80">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 font-12-rg text-white/40">
        {nearestExpiryLabel
          ? `가장 가까운 소멸 예정일 ${nearestExpiryLabel}`
          : '현재 소멸 예정 크레딧이 없어요.'}
      </p>
    </article>
  )
}
