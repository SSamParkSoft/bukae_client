import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export function PlanAccessNotice({ proRequired = false }: { proRequired?: boolean }) {
  return (
    <div role="alert" className="rounded-xl border border-highlight/20 bg-highlight/5 p-4">
      <p className="font-14-md text-white">{proRequired ? 'Pro 구독이 필요한 기능이에요' : 'Beta 체험을 모두 사용했어요'}</p>
      <Link href="/pricing" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-highlight px-4 py-2.5 font-13-md text-brand hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight">
        요금제 확인 <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>
  )
}
