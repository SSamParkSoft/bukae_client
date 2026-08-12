// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/server/authSession', () => ({
  getServerCurrentUser: vi.fn().mockResolvedValue(null),
}))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => createElement('a', { href }, children),
}))
vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => createElement('img', { alt }),
}))
vi.mock('./LoginPageTransition', () => ({
  LoginPageTransition: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}))
vi.mock('./LoginWithGoogleButton', () => ({
  LoginWithGoogleButton: () => createElement('button', { type: 'button' }, 'Google 로그인'),
}))
vi.mock('./TestAccountLoginForm', () => ({
  TestAccountLoginForm: () => createElement('button', { type: 'button' }, '테스트 계정 로그인'),
}))

import LoginPage from './page'

afterEach(() => cleanup())

describe('LoginPage footer flow', () => {
  it('keeps login content at least one viewport before the footer', async () => {
    render(await LoginPage())

    const footer = screen.getByRole('contentinfo')
    const content = footer.previousElementSibling as HTMLElement
    expect(content.className).toContain('min-h-dvh')
    expect(content.className).toContain('flex-1')
    expect(content.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
