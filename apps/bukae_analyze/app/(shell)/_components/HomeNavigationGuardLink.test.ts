// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const navigation = vi.hoisted(() => ({
  pathname: '/analysis',
  searchParams: new URLSearchParams('handoff=handoff-1&projectId=project-1'),
  router: { push: vi.fn() },
}))

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.searchParams,
}))
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ getQueryData: vi.fn(() => null) }),
}))
vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => createElement('img', props),
}))
vi.mock('@/public/logo.svg', () => ({ default: '/logo.svg' }))
vi.mock('@/features/shootingGuide/lib/generationState', () => ({
  isGenerationCompleted: () => false,
}))

import { HomeNavigationGuardLink } from './HomeNavigationGuardLink'

afterEach(() => {
  cleanup()
  navigation.router.push.mockReset()
})

describe('HomeNavigationGuardLink', () => {
  it('renders the confirmation backdrop through a body portal and preserves close actions', () => {
    const view = render(createElement(HomeNavigationGuardLink))

    fireEvent.click(screen.getByRole('button', { name: '홈으로 이동' }))

    const dialog = screen.getByRole('dialog', { name: '홈으로 이동할까요?' })
    const backdrop = dialog.parentElement
    expect(backdrop).not.toBeNull()
    expect(backdrop!.parentElement).toBe(document.body)
    expect(view.container.contains(backdrop!)).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: '계속 진행하기' }))
    expect(screen.queryByRole('dialog', { name: '홈으로 이동할까요?' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '홈으로 이동' }))
    fireEvent.click(screen.getByRole('button', { name: '나가기' }))
    expect(navigation.router.push).toHaveBeenCalledWith('/')
  })
})
