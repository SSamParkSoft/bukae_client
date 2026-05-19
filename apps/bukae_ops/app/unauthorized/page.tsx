import { signOutOps } from '@/lib/auth/actions'

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0f14] px-6 text-white">
      <section className="w-full max-w-md rounded-lg border border-white/10 bg-white/6 p-8">
        <p className="text-sm font-medium text-red-300">Access denied</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal text-white">
          허용된 운영 계정이 아닙니다.
        </h1>
        <p className="mt-3 text-sm leading-6 text-white/60">
          OPS_ALLOWED_EMAILS 환경변수에 등록된 Supabase Auth 계정으로 다시 로그인하세요.
        </p>
        <form action={signOutOps} className="mt-6">
          <button
            type="submit"
            className="h-10 rounded-md border border-white/15 px-4 text-sm font-medium text-white/75 transition hover:bg-white/10"
          >
            로그아웃
          </button>
        </form>
      </section>
    </main>
  )
}
