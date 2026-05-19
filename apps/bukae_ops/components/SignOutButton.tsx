import { signOutOps } from '@/lib/auth/actions'

export function SignOutButton() {
  return (
    <form action={signOutOps}>
      <button
        type="submit"
        className="h-9 rounded-md border border-white/15 px-3 text-sm font-medium text-white/75 transition hover:bg-white/10"
      >
        로그아웃
      </button>
    </form>
  )
}
