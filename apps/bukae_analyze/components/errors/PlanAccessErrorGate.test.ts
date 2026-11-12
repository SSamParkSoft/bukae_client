// @vitest-environment jsdom

import { createElement, type ComponentProps } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppError } from '@/lib/errors/appError'
import { PlanAccessErrorGate } from './PlanAccessErrorGate'

const mocks = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }))
afterEach(() => { cleanup(); mocks.replace.mockClear() })

function renderGate(overrides: Partial<ComponentProps<typeof PlanAccessErrorGate>> = {}) {
  const props: ComponentProps<typeof PlanAccessErrorGate> = { error: createAppError('pro_subscription_required'), children: createElement('p', null, 'existing result'), ...overrides }
  return render(createElement(PlanAccessErrorGate, props))
}

describe('PlanAccessErrorGate', () => {
  it('shows the shared responsive plan notice and sends default dismissal home', () => {
    renderGate()
    expect(screen.getByRole('dialog', { name: 'Pro 구독이 필요한 기능이에요' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(mocks.replace).toHaveBeenCalledWith('/')
  })

  it('preserves an explicit dismissal callback without routing', () => {
    const onDismiss = vi.fn()
    renderGate({ error: createAppError('beta_trial_exhausted'), onDismiss })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledOnce()
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('renders non-plan fallback without opening a dialog', () => {
    renderGate({ error: createAppError('server_error'), fallback: createElement('p', null, 'read error') })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('read error')).toBeTruthy()
    expect(screen.queryByText('existing result')).toBeNull()
  })

  it('leaves the result visible without an error', () => {
    renderGate({ error: null })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('existing result')).toBeTruthy()
  })
})
