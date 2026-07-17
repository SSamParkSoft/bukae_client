// @vitest-environment jsdom

import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'

const accountPanelCallbacks = vi.hoisted(() => ({ onOpenWithdrawal: vi.fn() }))

vi.mock('./AccountSettingsPanel', () => ({
  AccountSettingsPanel: (props: { onOpenWithdrawal: () => void }) => {
    accountPanelCallbacks.onOpenWithdrawal.mockImplementation(props.onOpenWithdrawal)
    return createElement('div', null, '계정 패널')
  },
}))
vi.mock('./SubscriptionCreditSettingsPanel', () => ({
  SubscriptionCreditSettingsPanel: () => createElement('div', null, '구독 크레딧 패널'),
}))
vi.mock('./BillingSettingsPanel', () => ({
  BillingSettingsPanel: () => createElement('div', null, '결제 청구 패널'),
}))
vi.mock('@/features/settings/hooks/useAccountWithdrawal', () => ({
  useAccountWithdrawal: () => ({
    check: null,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    isSubmitting: false,
    submit: vi.fn(),
    submitError: null,
  }),
}))

import { SettingsDialog } from './SettingsDialog'

const currentUser: CurrentUser = {
  id: '99999999-9999-4999-8999-999999999998',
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

  it('connects the account danger action to the nested withdrawal dialog', () => {
    render(createElement(SettingsDialog, {
      open: true,
      onClose: vi.fn(),
      returnFocusRef: { current: null },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))

    act(() => accountPanelCallbacks.onOpenWithdrawal())
    expect(screen.getByRole('dialog', { name: '회원탈퇴' })).toBeTruthy()
  })
})
