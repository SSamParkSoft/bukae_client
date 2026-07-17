// @vitest-environment jsdom

import { createElement } from 'react'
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

describe('InsufficientCreditErrorGate', () => {
  it('renders children unchanged for non-credit errors', () => {
    // eslint-disable-next-line react/no-children-prop
    render(createElement(
      InsufficientCreditErrorGate,
      {
        error: createAppError('network_error'),
        children: createElement('p', null, '기존 네트워크 오류 화면'),
      }
    ))

    expect(screen.getByText('기존 네트워크 오류 화면')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('owns the shared purchase presentation for insufficient credit', () => {
    // eslint-disable-next-line react/no-children-prop
    render(createElement(
      InsufficientCreditErrorGate,
      {
        error: createAppError('insufficient_credit'),
        children: createElement('button', null, '다시 시도'),
      }
    ))

    expect(screen.getByRole('dialog', { name: '크레딧이 부족해요' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '크레딧 구매하기' }).getAttribute('href')).toBe('/pricing')
    expect(screen.getByRole('button', { name: '처음으로' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  })

  it('routes every close input to home', () => {
    // eslint-disable-next-line react/no-children-prop
    render(createElement(
      InsufficientCreditErrorGate,
      {
        error: createAppError('insufficient_credit'),
        children: createElement('p', null, 'fallback'),
      }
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
