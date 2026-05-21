import { redirect } from 'next/navigation'
import { signInWithPassword } from '@/lib/auth/actions'
import { isAllowedOpsEmail } from '@/lib/auth/allowedEmails'
import { getOpsSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>
}) {
  const session = await getOpsSession()
  const params = await searchParams
  const email = session?.user?.email ?? null

  if (email && isAllowedOpsEmail(email)) {
    redirect('/dashboard')
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0f14] px-6 text-white">
      <section className="w-full max-w-sm rounded-lg border border-white/10 bg-white/6 p-8">
        <p className="text-sm font-medium text-white/50">Bukae Operations</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal text-white">
          운영 대시보드 로그인
        </h1>
        <p className="mt-3 text-sm leading-6 text-white/60">
          Supabase에 등록된 운영 계정만 접근할 수 있습니다.
        </p>
        {params?.error ? (
          <p className="mt-4 rounded-md border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200">
            이메일 또는 비밀번호를 확인하세요.
          </p>
        ) : null}
        <form action={signInWithPassword} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-white/75">Email</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              className="mt-1 h-11 w-full rounded-md border border-white/15 bg-[#10161d] px-3 text-sm text-white outline-none transition focus:border-white/60"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-white/75">Password</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              className="mt-1 h-11 w-full rounded-md border border-white/15 bg-[#10161d] px-3 text-sm text-white outline-none transition focus:border-white/60"
            />
          </label>
          <button
            type="submit"
            className="flex h-11 w-full items-center justify-center rounded-md bg-white px-4 text-sm font-medium text-[#0b0f14] transition hover:bg-white/85"
          >
            로그인
          </button>
        </form>
      </section>
    </main>
  )
}
