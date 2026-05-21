import {
  Activity,
  AlertTriangle,
  BarChart3,
  Database,
  Gauge,
  Home,
  Rocket,
  ShieldAlert,
  Smartphone,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { SignOutButton } from '@/components/SignOutButton'

const navItems = [
  { href: '/dashboard', label: '개요', icon: Home },
  { href: '/dashboard/sentry-issues', label: 'Sentry 이슈', icon: AlertTriangle },
  { href: '/dashboard/recent-events', label: '운영 이벤트', icon: Activity },
  { href: '/dashboard/timeline', label: '타임라인', icon: BarChart3 },
  { href: '/dashboard/vercel', label: '사용/성능 지표', icon: Gauge },
  { href: '/dashboard/error-priority', label: '오류 우선순위', icon: ShieldAlert },
  { href: '/dashboard/flow-dropoff?period=7d', label: '플로우 이탈', icon: BarChart3 },
  { href: '/dashboard/user-progress', label: '사용자 진행', icon: Users },
  { href: '/dashboard/ux-blockers', label: 'UX 병목', icon: ShieldAlert },
  { href: '/dashboard/mobile-handoff', label: '모바일 핸드오프', icon: Smartphone },
  { href: '/dashboard/deploy-health', label: '배포 상태', icon: Rocket },
  { href: '/dashboard/ingestion-health', label: '수집 상태', icon: Database },
] as const

export function OpsSidebar({ userEmail }: { userEmail?: string | null }) {
  return (
    <aside className="border-b border-white/10 bg-[#10161d] lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="flex h-full flex-col">
        <div className="border-b border-white/10 px-5 py-5">
          <p className="text-sm font-medium text-white/45">Bukae</p>
          <Link href="/dashboard" className="mt-1 block text-xl font-semibold tracking-normal text-white">
            Operations
          </Link>
          <p className="mt-2 truncate text-xs text-white/40">{userEmail ?? '-'}</p>
        </div>

        <nav className="flex gap-2 overflow-x-auto px-3 py-3 lg:block lg:flex-1 lg:space-y-1 lg:overflow-x-visible lg:overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon

            return (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium text-white/65 transition hover:bg-white/8 hover:text-white lg:flex"
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="hidden border-t border-white/10 p-4 lg:block">
          <SignOutButton />
        </div>
      </div>
    </aside>
  )
}

export function OpsShell({
  userEmail,
  children,
}: {
  userEmail?: string | null
  children: React.ReactNode
}) {
  return (
    <main className="min-h-screen bg-[#0b0f14] text-white lg:flex">
      <OpsSidebar userEmail={userEmail} />
      <div className="min-w-0 flex-1">{children}</div>
    </main>
  )
}
