import { signOutOps } from '@/lib/auth/actions'

export function SignOutButton() {
  return (
    <form action={signOutOps}>
      <button
        type="submit"
        className="h-9 rounded-md border border-zinc-300 px-3 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100"
      >
        로그아웃
      </button>
    </form>
  )
}
