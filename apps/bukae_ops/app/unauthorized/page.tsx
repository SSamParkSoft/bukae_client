import { signOutOps } from '@/lib/auth/actions'

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <section className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-red-600">Access denied</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal text-zinc-950">
          허용된 운영 계정이 아닙니다.
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-600">
          `OPS_ALLOWED_EMAILS` 환경변수에 등록된 Supabase Auth 계정으로 다시 로그인하세요.
        </p>
        <form action={signOutOps} className="mt-6">
          <button
            type="submit"
            className="h-10 rounded-md border border-zinc-300 px-4 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
          >
            로그아웃
          </button>
        </form>
      </section>
    </main>
  )
}
