// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const {
  replace,
  setUser,
  loginWithPassword,
  syncServerAccessToken,
  logoutWithAccessToken,
} = vi.hoisted(() => ({
  replace: vi.fn(),
  setUser: vi.fn(),
  loginWithPassword: vi.fn(),
  syncServerAccessToken: vi.fn(),
  logoutWithAccessToken: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))
vi.mock('@/store/useAuthStore', () => ({
  useAuthStore: (selector: (state: { setUser: typeof setUser }) => unknown) => selector({ setUser }),
}))
vi.mock('@/lib/services/auth', () => ({ loginWithPassword, logoutWithAccessToken }))
vi.mock('@/lib/services/authSession', () => ({ syncServerAccessToken }))
import { TestAccountLoginForm } from './TestAccountLoginForm'

afterEach(() => cleanup())

describe('TestAccountLoginForm', () => {
  beforeEach(() => {
    replace.mockReset()
    setUser.mockReset()
    loginWithPassword.mockReset()
    syncServerAccessToken.mockReset()
    logoutWithAccessToken.mockReset()
  })

  it('reveals blank fields only after the CTA is clicked', () => {
    render(createElement(TestAccountLoginForm))

    expect(screen.queryByLabelText('아이디')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '테스트 계정 로그인' }))

    expect((screen.getByLabelText('아이디') as HTMLInputElement).value).toBe('')
    expect((screen.getByLabelText('비밀번호') as HTMLInputElement).value).toBe('')
  })

  it('syncs the returned token and navigates home', async () => {
    loginWithPassword.mockResolvedValue({ accessToken: 'access-token', accessExpiresIn: 3600, tokenType: 'Bearer' })
    syncServerAccessToken.mockResolvedValue({
      id: '00000000-0000-4000-8000-202608120001',
      email: 'fixture@example.com',
      name: 'Fixture',
      profileImageUrl: null,
    })
    render(createElement(TestAccountLoginForm))
    fireEvent.click(screen.getByRole('button', { name: '테스트 계정 로그인' }))
    fireEvent.change(screen.getByLabelText('아이디'), { target: { value: 'fixture-id' } })
    fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'fixture-password' } })
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'))
    expect(syncServerAccessToken).toHaveBeenCalledWith('access-token')
    expect(setUser).toHaveBeenCalled()
  })

  it('uses direct bearer logout when session sync fails and shows a generic error', async () => {
    loginWithPassword.mockResolvedValue({ accessToken: 'access-token', accessExpiresIn: 3600, tokenType: 'Bearer' })
    syncServerAccessToken.mockRejectedValue(new Error('sync failed'))
    logoutWithAccessToken.mockResolvedValue(undefined)
    render(createElement(TestAccountLoginForm))
    fireEvent.click(screen.getByRole('button', { name: '테스트 계정 로그인' }))
    fireEvent.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => expect(logoutWithAccessToken).toHaveBeenCalledWith('access-token'))
    expect(screen.getByRole('alert').textContent).toContain('로그인에 실패했습니다.')
    expect(screen.queryByText('sync failed')).toBeNull()
  })
})
