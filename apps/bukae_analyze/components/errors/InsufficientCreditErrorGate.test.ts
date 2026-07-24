// @vitest-environment jsdom

import { createElement, type ComponentProps, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import { InsufficientCreditErrorGate } from './InsufficientCreditErrorGate'

const router = vi.hoisted(() => ({ replace: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => router,
}))

afterEach(() => {
  cleanup()
  router.replace.mockReset()
})

type GateProps = ComponentProps<typeof InsufficientCreditErrorGate>

function createGateProps(
  error: GateProps['error'],
  children: ReactNode,
  options: Pick<GateProps, 'fallback' | 'onDismiss'> = {},
): GateProps {
  return { error, children, ...options }
}

describe('InsufficientCreditErrorGate', () => {
  it('renders children for a missing error', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(null, createElement('p', null, '현재 작업 화면')),
    ))

    expect(screen.getByText('현재 작업 화면')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renders the current screen behind the shared purchase dialog', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(
        createAppError('insufficient_credit'),
        createElement('p', null, '기존 분석 화면'),
      ),
    ))

    expect(screen.getByText('기존 분석 화면')).toBeTruthy()
    const background = screen.getByTestId('insufficient-credit-background')
    expect(background.getAttribute('aria-hidden')).toBe('true')
    expect(background.hasAttribute('inert')).toBe(true)
    expect(screen.getByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '크레딧 구매하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByRole('button', { name: '처음으로' })).toBeTruthy()
  })

  it('uses onDismiss for overlay close controls and home navigation for the first button', () => {
    const onDismiss = vi.fn()
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(
        createAppError('insufficient_credit'),
        createElement('p', null, 'fallback'),
        { onDismiss },
      ),
    ))

    fireEvent.click(screen.getByRole('button', { name: '크레딧 부족 안내 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('insufficient-credit-backdrop'))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledTimes(3)
    expect(router.replace).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '처음으로' }))
    expect(onDismiss).toHaveBeenCalledTimes(4)
    expect(router.replace).toHaveBeenCalledTimes(1)
    expect(router.replace).toHaveBeenCalledWith('/')
  })

  it('renders the fallback for a non-credit error', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(
        createAppError('network_error'),
        createElement('p', null, '기존 오류 화면'),
        { fallback: createElement('p', null, '일반 오류 fallback') },
      ),
    ))

    expect(screen.getByText('일반 오류 fallback')).toBeTruthy()
    expect(screen.queryByText('기존 오류 화면')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
