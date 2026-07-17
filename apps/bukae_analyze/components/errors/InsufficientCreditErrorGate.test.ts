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
): GateProps {
  return { error, children }
}

describe('InsufficientCreditErrorGate', () => {
  it('renders children unchanged for non-credit errors', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(
        createAppError('network_error'),
        createElement('p', null, '기존 네트워크 오류 화면'),
      ),
    ))

    expect(screen.getByText('기존 네트워크 오류 화면')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('owns the shared purchase presentation for insufficient credit', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(
        createAppError('insufficient_credit'),
        createElement('button', null, '다시 시도'),
      ),
    ))

    expect(screen.getByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '크레딧 구매하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByRole('button', { name: '처음으로' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  })

  it('routes every close input to home', () => {
    render(createElement(
      InsufficientCreditErrorGate,
      createGateProps(
        createAppError('insufficient_credit'),
        createElement('p', null, 'fallback'),
      ),
    ))

    fireEvent.click(screen.getByRole('button', { name: '처음으로' }))
    fireEvent.click(screen.getByRole('button', { name: '크레딧 부족 안내 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('insufficient-credit-backdrop'))
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(router.replace).toHaveBeenCalledTimes(4)
    expect(router.replace).toHaveBeenNthCalledWith(1, '/')
    expect(router.replace).toHaveBeenNthCalledWith(2, '/')
    expect(router.replace).toHaveBeenNthCalledWith(3, '/')
    expect(router.replace).toHaveBeenNthCalledWith(4, '/')
  })
})
