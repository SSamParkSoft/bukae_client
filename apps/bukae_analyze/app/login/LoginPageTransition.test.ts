// @vitest-environment jsdom

import { createElement, type ComponentProps, type ReactNode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  LOGIN_REDIRECT_START_EVENT,
  LoginPageTransition,
} from './LoginPageTransition'

afterEach(() => cleanup())

type LoginPageTransitionProps = ComponentProps<typeof LoginPageTransition>

function createTransitionProps(children: ReactNode): LoginPageTransitionProps {
  return { children }
}

describe('LoginPageTransition redirect overlay', () => {
  it('keeps the redirect status overlay fixed to the viewport above page content', async () => {
    render(createElement(LoginPageTransition, createTransitionProps(createElement('footer', null, 'footer'))))

    await act(async () => {
      window.dispatchEvent(new Event(LOGIN_REDIRECT_START_EVENT))
    })

    const overlay = await screen.findByRole('status', { name: '로그인 연결 중' })
    expect(overlay.className).toContain('fixed')
    expect(overlay.className).toContain('inset-0')
    expect(overlay.className).toContain('z-50')
  })
})
