'use client'

import type { RefObject } from 'react'
import type { CurrentUser } from '@/lib/services/auth'

export interface AccountSettingsPanelProps {
  currentUser: CurrentUser
  isLoggingOut: boolean
  onLogout: () => Promise<void> | void
  onOpenWithdrawal: () => void
  withdrawalTriggerRef?: RefObject<HTMLButtonElement | null>
}

export function AccountSettingsPanel({
  currentUser,
  isLoggingOut,
  onLogout,
  onOpenWithdrawal,
  withdrawalTriggerRef,
}: AccountSettingsPanelProps) {
  return (
    <section aria-labelledby="account-settings-title" className="space-y-5">
      <div>
        <p className="font-13-md text-white/50">계정</p>
        <h3 id="account-settings-title" className="mt-2 font-20-md text-white">계정 정보</h3>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <div className="flex items-center gap-4">
          {currentUser.profileImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUser.profileImageUrl}
              alt=""
              width={48}
              height={48}
              className="size-12 rounded-full object-cover"
            />
          ) : (
            <div className="flex size-12 items-center justify-center rounded-full bg-white/15 font-18-md text-white">
              {currentUser.name.charAt(0) || '?'}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate font-16-md text-white">{currentUser.name || '이름 없음'}</p>
            <p className="mt-1 truncate font-14-rg text-white/55">
              {currentUser.email ?? '이메일 정보를 불러오지 못했습니다'}
            </p>
          </div>
        </div>

        <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 font-13-md text-white/65">
          Google 계정으로 로그인됨
        </p>

        <button
          type="button"
          onClick={() => { void onLogout() }}
          disabled={isLoggingOut}
          className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full border border-white/15 px-4 font-14-md text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-wait disabled:text-white/35"
        >
          {isLoggingOut ? '로그아웃 중' : '로그아웃'}
        </button>
      </div>

      <div className="rounded-2xl border border-red-300/15 bg-red-500/[0.06] p-4">
        <p className="font-14-md text-red-100">계정 탈퇴</p>
        <p className="mt-2 font-13-rg leading-5 text-white/55">
          탈퇴하면 프로젝트와 분석 결과를 복구할 수 없습니다.
        </p>
        <button
          ref={withdrawalTriggerRef}
          type="button"
          onClick={onOpenWithdrawal}
          className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full border border-red-200/30 px-4 font-14-md text-red-100 transition-colors hover:bg-red-400/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-200"
        >
          회원탈퇴
        </button>
      </div>
    </section>
  )
}
