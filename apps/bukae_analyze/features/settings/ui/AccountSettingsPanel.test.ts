// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'
import { AccountSettingsPanel } from './AccountSettingsPanel'

const currentUser: CurrentUser = {
  id: '99999999-9999-4999-8999-999999999999',
  name: '박희웅',
  email: 'heewung0105@gmail.com',
  profileImageUrl: null,
}

afterEach(() => cleanup())

describe('AccountSettingsPanel', () => {
  it('renders read-only Google identity and shared logout without deletion controls', () => {
    const onLogout = vi.fn()
    render(createElement(AccountSettingsPanel, {
      currentUser,
      isLoggingOut: false,
      onLogout,
      onOpenWithdrawal: vi.fn(),
    }))

    expect(screen.getByText('박희웅')).toBeTruthy()
    expect(screen.getByText('heewung0105@gmail.com')).toBeTruthy()
    expect(screen.getByText('Google 계정으로 로그인됨')).toBeTruthy()
    expect(screen.getByRole('button', { name: '회원탈퇴' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }))
    expect(onLogout).toHaveBeenCalledOnce()
  })

  it('renders a safe email fallback when the OAuth email is unavailable', () => {
    render(createElement(AccountSettingsPanel, {
      currentUser: { ...currentUser, email: null },
      isLoggingOut: false,
      onLogout: vi.fn(),
      onOpenWithdrawal: vi.fn(),
    }))

    expect(screen.getByText('이메일 정보를 불러오지 못했습니다')).toBeTruthy()
  })

  it('opens the withdrawal confirmation instead of deleting immediately', () => {
    const onOpenWithdrawal = vi.fn()
    render(createElement(AccountSettingsPanel, {
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
      onOpenWithdrawal,
    }))

    fireEvent.click(screen.getByRole('button', { name: '회원탈퇴' }))
    expect(onOpenWithdrawal).toHaveBeenCalledOnce()
  })
})
