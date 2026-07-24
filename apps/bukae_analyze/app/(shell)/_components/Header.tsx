'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useCallback, useRef, useState, type RefObject } from 'react'
import type { CurrentUser } from '@/lib/services/auth'
import { LAYOUT } from '@/lib/config/layout'
import { useAuthStore } from '@/store/useAuthStore'
import {
  useHeaderProfile,
  type HeaderProfileState,
} from '@/features/auth/hooks/state/useHeaderProfile'
import { OpenChatButton } from './OpenChatButton'
import { FeedbackButton } from './FeedbackButton'
import { HomeNavigationGuardLink } from './HomeNavigationGuardLink'
import { SettingsDialog } from '@/features/settings/ui/SettingsDialog'

function UserProfileMenu({
  profile,
  onOpenSettings,
  settingsButtonRef,
}: {
  profile: HeaderProfileState
  onOpenSettings: () => void
  settingsButtonRef: RefObject<HTMLButtonElement | null>
}) {
  const {
    name,
    profileImageUrl,
    creditViewModel,
    isLoggingOut,
    handleLogout,
  } = profile

  return (
    <div className="group relative z-50">
      {/* 프로필 */}
      <button type="button" className="flex cursor-pointer items-center gap-2" aria-haspopup="menu">
        {profileImageUrl ? (
          <Image
            src={profileImageUrl}
            alt={name}
            width={32}
            height={32}
            className="rounded-full object-cover"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 font-14-md text-white">
            {name.charAt(0)}
          </div>
        )}
        <span className="font-14-md text-white">{name}</span>
      </button>

      {/* 호버/포커스 드롭다운 */}
      <div className="pointer-events-none absolute right-0 top-full z-50 pt-2 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
        <div className="min-w-[240px] overflow-hidden rounded-xl border border-white/10 bg-brand/90 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-glass-soft">
          <div className="space-y-2 border-b border-white/10 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-12-md text-white/50">plan</span>
              <span className="font-13-md text-highlight">
                {creditViewModel.planLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-12-md text-white/50">credits</span>
              <span className="font-13-md text-white/85">
                {creditViewModel.creditsLabel}
              </span>
            </div>
          </div>
          <Link
            href="/projects"
            className="block w-full px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10"
          >
            내 프로젝트
          </Link>
          <Link
            href="/pricing"
            className="block w-full px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10"
          >
            업그레이드
          </Link>
          <button
            ref={settingsButtonRef}
            type="button"
            onClick={onOpenSettings}
            className="w-full px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10"
          >
            설정
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10 disabled:cursor-wait disabled:text-white/50"
          >
            {isLoggingOut ? '로그아웃 중' : '로그아웃'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Header({
  isAuthenticated = false,
  initialUser = null,
}: {
  isAuthenticated?: boolean
  initialUser?: CurrentUser | null
}) {
  const user = useAuthStore((s) => s.user)
  const sessionInvalidated = useAuthStore((s) => s.sessionInvalidated)
  const resolvedUser = sessionInvalidated ? null : user ?? initialUser
  const profile = useHeaderProfile(resolvedUser)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  return (
    <header
      className="relative z-50 w-full flex items-center justify-between px-18 shrink-0"
      style={{ height: LAYOUT.HEADER_HEIGHT }}
    >
      <HomeNavigationGuardLink />

      <div className="flex items-center gap-3">
        <OpenChatButton />
        <FeedbackButton user={resolvedUser} />
        {resolvedUser ? (
          <UserProfileMenu
            profile={profile}
            onOpenSettings={openSettings}
            settingsButtonRef={settingsButtonRef}
          />
        ) : !isAuthenticated ? (
          <Link
            href="/login"
            className="px-4 py-2 text-sm font-regular text-white hover:bg-white/10 backdrop-blur-[2px] rounded-full"
          >
            로그인
          </Link>
        ) : (
          <div className="h-8 w-[120px]" />
        )}
      </div>
      {resolvedUser ? (
        <SettingsDialog
          open={settingsOpen}
          onClose={closeSettings}
          returnFocusRef={settingsButtonRef}
          currentUser={resolvedUser}
          isLoggingOut={profile.isLoggingOut}
          onLogout={profile.handleLogout}
        />
      ) : null}
    </header>
  )
}
