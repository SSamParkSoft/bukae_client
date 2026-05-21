import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { requireOpsSession } from '@/lib/auth/session'
import { OpsShell } from './OpsSidebar'

export async function DashboardPageFrame({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  const session = await requireOpsSession()

  return (
    <OpsShell userEmail={session.user?.email}>
      <header className="border-b border-white/10 bg-[#10161d]">
        <div className="mx-auto max-w-7xl px-6 py-4">
          <div>
            <p className="text-sm font-medium text-white/50">운영 대시보드</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-normal text-white">{title}</h1>
            <p className="mt-2 text-sm text-white/50">{description}</p>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-6 py-8">{children}</div>
    </OpsShell>
  )
}

export function SectionPanel({
  title,
  children,
  href,
}: {
  title: string
  children: React.ReactNode
  href?: string
}) {
  return (
    <section className="rounded-lg border border-white/10 bg-white/6">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <h2 className="text-base font-semibold tracking-normal text-white">{title}</h2>
        {href ? (
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-sm font-medium text-white/60 transition hover:text-white"
          >
            전체 보기
            <ExternalLink className="size-3" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  )
}
