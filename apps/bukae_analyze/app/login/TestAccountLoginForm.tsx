'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { loginWithPassword, logoutWithAccessToken } from '@/lib/services/auth'
import { syncServerAccessToken } from '@/lib/services/authSession'
import { useAuthStore } from '@/store/useAuthStore'
import { clearHomeEntranceSeen } from '@/lib/storage/homeEntranceStorage'

const GENERIC_LOGIN_ERROR = '로그인에 실패했습니다. 입력한 정보를 확인해주세요.'

export function TestAccountLoginForm() {
  const router = useRouter()
  const setUser = useAuthStore((state) => state.setUser)
  const [isOpen, setIsOpen] = useState(false)
  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return

    setIsPending(true)
    setErrorMessage(null)

    try {
      const token = await loginWithPassword(id, password)
      try {
        const user = await syncServerAccessToken(token.accessToken)
        setUser(user)
        clearHomeEntranceSeen()
        router.replace('/')
      } catch (syncError) {
        await logoutWithAccessToken(token.accessToken).catch(() => undefined)
        throw syncError
      }
    } catch {
      setErrorMessage(GENERIC_LOGIN_ERROR)
    } finally {
      setIsPending(false)
    }
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        className="rounded-full border border-white/30 px-6 py-3 font-15-md text-white transition-colors hover:bg-white/10"
        onClick={() => setIsOpen(true)}
      >
        테스트 계정 로그인
      </button>
    )
  }

  return (
    <form className="flex w-full max-w-xs flex-col gap-3" onSubmit={handleSubmit}>
      <label className="flex flex-col gap-1.5 font-13-md text-white/80">
        아이디
        <input
          className="rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-white/40 focus:border-white/60"
          type="text"
          value={id}
          autoComplete="off"
          onChange={(event) => setId(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1.5 font-13-md text-white/80">
        비밀번호
        <input
          className="rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-white outline-none placeholder:text-white/40 focus:border-white/60"
          type="password"
          value={password}
          autoComplete="off"
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <button
        type="submit"
        className="rounded-full bg-white px-6 py-3 font-15-md text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
        disabled={isPending}
      >
        {isPending ? '로그인 중...' : '로그인'}
      </button>
      {errorMessage ? <p role="alert" className="font-13-md text-red-200">{errorMessage}</p> : null}
    </form>
  )
}
