// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { useAuthStore, useHeaderProfile } = vi.hoisted(() => ({
  useAuthStore: vi.fn(),
  useHeaderProfile: vi.fn(),
}))

vi.mock('@/store/useAuthStore', () => ({ useAuthStore }))
vi.mock('@/features/auth/hooks/state/useHeaderProfile', () => ({ useHeaderProfile }))
vi.mock('@/features/settings/ui/SettingsDialog', () => ({ SettingsDialog: () => null }))
vi.mock('./HomeNavigationGuardLink', () => ({ HomeNavigationGuardLink: () => createElement('div', null, 'home') }))
vi.mock('./OpenChatButton', () => ({ OpenChatButton: () => createElement('button', { type: 'button' }, 'chat') }))
vi.mock('./FeedbackButton', () => ({ FeedbackButton: () => createElement('button', { type: 'button' }, 'feedback') }))

import { Header } from './Header'

afterEach(() => cleanup())

describe('Header', () => {
  it('keeps project, upgrade, settings, logout order in the profile menu', () => {
    useAuthStore.mockImplementation((selector: (state: { user: null }) => unknown) => selector({ user: null }))
    useHeaderProfile.mockReturnValue({
      name: 'E2E Tester',
      email: 'e2e@bukae.test',
      profileImageUrl: null,
      creditViewModel: { planLabel: 'beta', creditsLabel: '3,000' },
      isLoggingOut: false,
      handleLogout: vi.fn(),
    })

    render(createElement(Header, {
      isAuthenticated: true,
      initialUser: { id: '99999999-9999-4999-8999-999999999997', email: 'e2e@bukae.test', name: 'E2E Tester', profileImageUrl: null },
    }))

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
})
