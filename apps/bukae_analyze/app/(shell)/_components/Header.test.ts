// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { useAuthStore, useHeaderProfile, usePathname } = vi.hoisted(() => ({
  useAuthStore: vi.fn(),
  useHeaderProfile: vi.fn(),
  usePathname: vi.fn(),
}))

const authState = {
  user: null,
  sessionInvalidated: false,
}

vi.mock('@/store/useAuthStore', () => ({ useAuthStore }))
vi.mock('@/features/auth/hooks/state/useHeaderProfile', () => ({ useHeaderProfile }))
vi.mock('next/navigation', () => ({ usePathname }))
vi.mock('@/lib/pwa/usePwaInstall', () => ({ usePwaInstall: () => ({}) }))
vi.mock('@/components/pwa/PwaInstallPromotion', () => ({ PwaInstallPromotion: () => null }))
vi.mock('@/features/settings/ui/SettingsDialog', () => ({
  SettingsDialog: ({ open }: { open: boolean }) => open
    ? createElement('div', null, 'settings-open')
    : null,
}))
vi.mock('./HomeNavigationGuardLink', () => ({ HomeNavigationGuardLink: () => createElement('div', null, 'home') }))
vi.mock('./OpenChatButton', () => ({ OpenChatButton: () => createElement('button', { type: 'button' }, 'chat') }))
vi.mock('./FeedbackButton', () => ({
  FeedbackButton: ({ user }: { user: unknown }) => createElement(
    'button',
    { type: 'button' },
    user ? 'feedback-authenticated' : 'feedback-anonymous',
  ),
}))

import { Header } from './Header'

afterEach(() => cleanup())

describe('Header', () => {
  afterEach(() => {
    authState.user = null
    authState.sessionInvalidated = false
    usePathname.mockReturnValue('/')
  })

  it('keeps project, upgrade, settings, logout order in the profile menu', () => {
    useAuthStore.mockImplementation((selector: (state: typeof authState) => unknown) => selector(authState))
    useHeaderProfile.mockReturnValue({
      name: 'E2E Tester',
      email: 'e2e@bukae.test',
      profileImageUrl: null,
      planLabel: 'beta',
      isLoggingOut: false,
      handleLogout: vi.fn(),
    })

    render(createElement(Header, {
      isAuthenticated: true,
      initialUser: { id: '99999999-9999-4999-8999-999999999997', email: 'e2e@bukae.test', name: 'E2E Tester', profileImageUrl: null },
    }))

    fireEvent.click(screen.getByRole('button', { name: /E2E Tester$/ }))
    const projectsLink = screen.getByRole('link', { name: '내 프로젝트' })
    const upgradeLink = screen.getByRole('link', { name: '업그레이드' })
    expect(projectsLink.getAttribute('href')).toBe('/projects')
    expect(upgradeLink.getAttribute('href')).toBe('/pricing')

    const menu = projectsLink.parentElement
    expect(menu).toBeTruthy()
    expect([...menu!.querySelectorAll('a,button')].map((element) => element.textContent?.trim())).toEqual([
      '내 프로젝트',
      '업그레이드',
      '설정',
      '로그아웃',
    ])
  })

  it('opens and closes the profile menu when the trigger is tapped', () => {
    useAuthStore.mockImplementation((selector: (state: typeof authState) => unknown) => selector(authState))
    useHeaderProfile.mockReturnValue({
      name: 'E2E Tester',
      email: 'e2e@bukae.test',
      profileImageUrl: null,
      planLabel: 'beta',
      isLoggingOut: false,
      handleLogout: vi.fn(),
    })

    render(createElement(Header, {
      isAuthenticated: true,
      initialUser: { id: '99999999-9999-4999-8999-999999999997', email: 'e2e@bukae.test', name: 'E2E Tester', profileImageUrl: null },
    }))

    const profileTrigger = screen.getByRole('button', { name: /E2E Tester$/ })
    expect(profileTrigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(profileTrigger)
    expect(profileTrigger.getAttribute('aria-expanded')).toBe('true')
    const dropdown = screen.getByRole('link', { name: '내 프로젝트' }).parentElement?.parentElement
    expect(dropdown?.className).toContain('opacity-100')
    expect(dropdown?.hasAttribute('inert')).toBe(false)

    fireEvent.click(profileTrigger)
    expect(profileTrigger.getAttribute('aria-expanded')).toBe('false')
    expect(dropdown?.hasAttribute('inert')).toBe(true)
    expect(dropdown?.getAttribute('aria-hidden')).toBe('true')
  })

  it('removes identity, feedback, settings, and fallback user after session invalidation', () => {
    useAuthStore.mockImplementation((selector: (state: typeof authState) => unknown) => selector(authState))
    useHeaderProfile.mockReturnValue({
      name: 'E2E Tester',
      email: 'e2e@bukae.test',
      profileImageUrl: null,
      planLabel: 'beta',
      isLoggingOut: false,
      handleLogout: vi.fn(),
    })

    const view = render(createElement(Header, {
      isAuthenticated: true,
      initialUser: { id: '99999999-9999-4999-8999-999999999997', email: 'e2e@bukae.test', name: 'E2E Tester', profileImageUrl: null },
    }))

    fireEvent.click(screen.getByRole('button', { name: /E2E Tester$/ }))
    fireEvent.click(screen.getByRole('button', { name: '설정' }))
    expect(screen.getByText('settings-open')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'feedback-authenticated' })).toBeTruthy()

    authState.sessionInvalidated = true
    view.rerender(createElement(Header, {
      isAuthenticated: true,
      initialUser: { id: '99999999-9999-4999-8999-999999999997', email: 'e2e@bukae.test', name: 'E2E Tester', profileImageUrl: null },
    }))

    expect(screen.queryByText('E2E Tester')).toBeNull()
    expect(screen.queryByRole('link', { name: '내 프로젝트' })).toBeNull()
    expect(screen.queryByRole('button', { name: '설정' })).toBeNull()
    expect(screen.queryByText('settings-open')).toBeNull()
    expect(screen.getByRole('button', { name: 'feedback-anonymous' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '로그인' })).toBeTruthy()
  })

  it('uses compact mobile header spacing for an anonymous user', () => {
    authState.sessionInvalidated = true
    useAuthStore.mockImplementation((selector: (state: typeof authState) => unknown) => selector(authState))
    useHeaderProfile.mockReturnValue({})

    render(createElement(Header))

    expect(document.querySelector('header')?.className).toContain('px-5')
    expect(screen.getByRole('link', { name: '로그인' }).className).toContain('px-2')
    expect(screen.getByRole('link', { name: '로그인' }).parentElement?.className).toContain('ml-auto')
    expect(screen.getByRole('button', { name: 'chat' }).parentElement?.className).toContain('fixed')
    expect(screen.getByRole('button', { name: 'chat' }).parentElement?.className).toContain('flex-col')
  })

  it('does not flash a login link while the initial session is unresolved', () => {
    useAuthStore.mockImplementation((selector: (state: typeof authState) => unknown) => selector(authState))
    useHeaderProfile.mockReturnValue({})

    const view = render(createElement(Header))
    expect(screen.queryByRole('link', { name: '로그인' })).toBeNull()

    authState.sessionInvalidated = true
    view.rerender(createElement(Header))
    expect(screen.getByRole('link', { name: '로그인' })).toBeTruthy()
  })

  it('hides the home logo only on the home route', () => {
    useAuthStore.mockImplementation((selector: (state: typeof authState) => unknown) => selector(authState))
    useHeaderProfile.mockReturnValue({})
    usePathname.mockReturnValue('/')

    const view = render(createElement(Header))
    expect(screen.queryByText('home')).toBeNull()

    usePathname.mockReturnValue('/reference')
    view.rerender(createElement(Header))
    expect(screen.getByText('home')).toBeTruthy()
  })
})
