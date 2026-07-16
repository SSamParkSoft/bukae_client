// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'

vi.mock('./AccountSettingsPanel', () => ({
  AccountSettingsPanel: () => createElement('div', null, '계정 패널'),
}))
vi.mock('./SubscriptionCreditSettingsPanel', () => ({
  SubscriptionCreditSettingsPanel: () => createElement('div', null, '구독 크레딧 패널'),
}))
vi.mock('./BillingSettingsPanel', () => ({
  BillingSettingsPanel: () => createElement('div', null, '결제 청구 패널'),
}))

import { SettingsDialog } from './SettingsDialog'

const currentUser: CurrentUser = {
  email: 'settings@test.com',
  name: '설정 사용자',
  profileImageUrl: null,
}

afterEach(() => cleanup())

describe('SettingsDialog', () => {
  it('composes all three real panel slots and resets to account on reopen', () => {
    const view = render(createElement(SettingsDialog, {
      open: true,
      onClose: vi.fn(),
      returnFocusRef: { current: null },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))

    expect(screen.getByText('계정 패널')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: '구독 및 크레딧' }))
    expect(screen.getByText('구독 크레딧 패널')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: '결제 및 청구' }))
    expect(screen.getByText('결제 청구 패널')).toBeTruthy()

    view.rerender(createElement(SettingsDialog, {
      open: false,
      onClose: vi.fn(),
      returnFocusRef: { current: null },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))
    view.rerender(createElement(SettingsDialog, {
      open: true,
      onClose: vi.fn(),
      returnFocusRef: { current: null },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))
    expect(screen.getByText('계정 패널')).toBeTruthy()
  })
})
