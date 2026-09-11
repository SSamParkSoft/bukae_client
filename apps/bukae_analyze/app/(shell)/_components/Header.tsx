'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { BadgeCheck, Coins, Crown, FolderKanban, LogOut, Settings } from 'lucide-react'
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
import { PwaInstallPromotion } from '@/components/pwa/PwaInstallPromotion'
import { usePwaInstall } from '@/lib/pwa/usePwaInstall'

function UserProfileMenu({
  profile,
  onOpenSettings,
  profileButtonRef,
}: {
  profile: HeaderProfileState
  onOpenSettings: () => void
  profileButtonRef: RefObject<HTMLButtonElement | null>
}) {
  const {
    name,
    profileImageUrl,
    creditViewModel,
    isLoggingOut,
    handleLogout,
  } = profile
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && profileMenuRef.current?.contains(document.activeElement)) {
        setIsMenuOpen(false)
        profileButtonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [profileButtonRef])

  return (
    <div
      ref={profileMenuRef}
      data-profile-menu-open={isMenuOpen ? 'true' : undefined}
      className="relative z-50"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setIsMenuOpen(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) setIsMenuOpen(false)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsMenuOpen(false)
      }}
    >
      {/* 프로필 */}
      <button
        type="button"
        ref={profileButtonRef}
        className="flex cursor-pointer items-center gap-2"
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        onClick={() => setIsMenuOpen((open) => !open)}
      >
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
        <span className="hidden font-14-md text-white sm:inline">{name}</span>
      </button>

      {/* 호버/클릭 드롭다운 */}
      <div
        aria-hidden={!isMenuOpen}
        inert={!isMenuOpen}
        className={`${isMenuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'} absolute right-0 top-full z-50 pt-2 transition-opacity`}
      >
        <div className="min-w-[240px] overflow-hidden rounded-xl border border-white/10 bg-brand/90 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-glass-soft">
          <div className="space-y-2 border-b border-white/10 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-12-md text-white/50"><BadgeCheck aria-hidden size={15} className="text-white" />plan</span>
              <span className="font-13-md capitalize text-highlight">
                {creditViewModel.planLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-12-md text-white/50"><Coins aria-hidden size={15} className="text-white" />credits</span>
              <span className="font-13-md text-white/85">
                {creditViewModel.creditsLabel}
              </span>
            </div>
          </div>
          <Link
            href="/projects"
            onClick={() => setIsMenuOpen(false)}
            className="flex w-full items-center gap-2 px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10"
          >
            <FolderKanban aria-hidden size={16} className="text-white" />
            내 프로젝트
          </Link>
          <Link
            href="/pricing"
            onClick={() => setIsMenuOpen(false)}
            className="flex w-full items-center gap-2 px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10"
          >
            <Crown aria-hidden size={16} className="text-white" />
            업그레이드
          </Link>
          <button
            type="button"
            onClick={() => {
              setIsMenuOpen(false)
              onOpenSettings()
            }}
            className="flex w-full items-center gap-2 px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10"
          >
            <Settings aria-hidden size={16} className="text-white" />
            설정
          </button>
          <button
            type="button"
            onClick={() => {
              setIsMenuOpen(false)
              void handleLogout()
            }}
            disabled={isLoggingOut}
            className="flex w-full items-center gap-2 px-4 py-3 text-left font-14-md text-white/80 transition-colors hover:bg-white/10 disabled:cursor-wait disabled:text-white/50"
          >
            <LogOut aria-hidden size={16} className="text-white" />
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
  const pathname = usePathname()
  const sessionInvalidated = useAuthStore((s) => s.sessionInvalidated)
  const resolvedUser = sessionInvalidated ? null : user ?? initialUser
  const profile = useHeaderProfile(resolvedUser)
  const install = usePwaInstall()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const profileButtonRef = useRef<HTMLButtonElement>(null)
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  return (
    <header
      className="relative z-50 flex w-full shrink-0 items-center justify-between px-5 sm:px-18"
      style={{ height: LAYOUT.HEADER_HEIGHT }}
    >
      {pathname === '/' ? null : <HomeNavigationGuardLink />}

      <div style={{ position: 'relative' }} className="ml-auto flex items-center gap-2 sm:gap-3">
        {resolvedUser ? (
          <UserProfileMenu
            profile={profile}
            onOpenSettings={openSettings}
            profileButtonRef={profileButtonRef}
          />
        ) : !isAuthenticated ? (
          <Link
            href="/login"
            className="rounded-full px-2 py-2 text-sm font-regular text-white backdrop-blur-[2px] hover:bg-white/10 sm:px-4"
          >
            로그인
          </Link>
        ) : (
          <div className="h-8 w-[120px]" />
        )}
        <PwaInstallPromotion active={pathname === '/'} install={install} />
      </div>
      {resolvedUser ? (
        <SettingsDialog
          install={install}
          open={settingsOpen}
          onClose={closeSettings}
          returnFocusRef={profileButtonRef}
          currentUser={resolvedUser}
          isLoggingOut={profile.isLoggingOut}
          onLogout={profile.handleLogout}
          />
        ) : null}
      <div data-floating-support className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2 sm:bottom-8 sm:right-8">
        <OpenChatButton />
        <FeedbackButton user={resolvedUser} />
      </div>
    </header>
  )
}
