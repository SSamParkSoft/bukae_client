// @vitest-environment jsdom

import { createElement, type ComponentProps } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/store/useAuthStore'
import { AppShell } from './AppShell'

const route = vi.hoisted(() => ({ pathname: '/', push: vi.fn() }))
vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: route.push }),
}))
vi.mock('./Header', () => ({ Header: () => createElement('header', null, '서비스 헤더') }))
vi.mock('./MainBottomFade', () => ({ MainBottomFade: () => null }))
vi.mock('@/features/analyzeWorkflow', () => ({
  AnalyzeWorkflowProgressSidebar: () => null,
  AnalyzeWorkflowNextStepSidebar: () => null,
}))
vi.mock('@/app/_components/landing/LandingPage', () => ({
  LandingPage: () => createElement('div', null, '팀원 랜딩'),
}))

const user = { id: 'shell-test-user', email: null, name: 'Creator', profileImageUrl: null }
function view(overrides: Partial<ComponentProps<typeof AppShell>> = {}) {
  const props: ComponentProps<typeof AppShell> = {
    children: createElement('div', null, '기존 기능 화면'),
    ...overrides,
  }
  return createElement(AppShell, props, props.children)
}

beforeEach(() => {
  route.pathname = '/'
  useAuthStore.setState({ user: null, sessionInvalidated: false })
})
afterEach(cleanup)

describe('AppShell audience composition', () => {
  it('renders the guest landing in one scroll container without the service header', () => {
    useAuthStore.setState({ sessionInvalidated: true })
    render(view())
    expect(screen.getByText('팀원 랜딩')).toBeTruthy()
    expect(screen.queryByText('서비스 헤더')).toBeNull()
    expect(screen.queryByText('기존 기능 화면')).toBeNull()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('main').hasAttribute('data-landing-scroll')).toBe(true)
  })

  it('preserves the service shell for an authenticated root visit', () => {
    render(view({ initialUser: user, isAuthenticated: true }))
    expect(screen.getByText('서비스 헤더')).toBeTruthy()
    expect(screen.getByText('기존 기능 화면')).toBeTruthy()
    expect(screen.queryByText('팀원 랜딩')).toBeNull()
  })

  it('renders the landing immediately while background session recovery runs', () => {
    render(view())
    expect(screen.getByText('팀원 랜딩')).toBeTruthy()
    expect(screen.queryByText('서비스 헤더')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('preserves the existing shell on non-root routes', () => {
    route.pathname = '/projects'
    useAuthStore.setState({ sessionInvalidated: true })
    render(view())
    expect(screen.getByText('서비스 헤더')).toBeTruthy()
    expect(screen.getByText('기존 기능 화면')).toBeTruthy()
    expect(screen.queryByText('팀원 랜딩')).toBeNull()
  })
})
