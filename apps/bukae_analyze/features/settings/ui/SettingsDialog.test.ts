// @vitest-environment jsdom

import { createElement, type RefObject } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '@/lib/services/auth'

const accountPanelCallbacks = vi.hoisted(() => ({ onOpenWithdrawal: vi.fn() }))

vi.mock('./ConnectedAppsPanel', () => ({ ConnectedAppsPanel: () => createElement('div', null, '연결된 앱 패널') }))
vi.mock('./AccountSettingsPanel', () => ({
  AccountSettingsPanel: (props: {
    onOpenWithdrawal: () => void
    withdrawalTriggerRef?: RefObject<HTMLButtonElement | null>
  }) => {
    accountPanelCallbacks.onOpenWithdrawal.mockImplementation(props.onOpenWithdrawal)
    return createElement(
      'div',
      null,
      createElement('span', null, '계정 패널'),
      createElement(
        'button',
        { ref: props.withdrawalTriggerRef, type: 'button', onClick: props.onOpenWithdrawal },
        '회원탈퇴 확인 열기',
      ),
    )
  },
}))
vi.mock('./SubscriptionSettingsPanel', () => ({
  SubscriptionSettingsPanel: () => createElement('div', null, '구독 패널'),
}))
vi.mock('./BillingSettingsPanel', () => ({
  BillingSettingsPanel: () => createElement('div', null, '결제 청구 패널'),
}))
vi.mock('@/features/settings/hooks/useAccountWithdrawal', () => ({
  useAccountWithdrawal: () => ({
    check: { allowed: true, code: 'ACCOUNT_WITHDRAWAL_ALLOWED', blockers: [] },
    latestCheck: { allowed: true, code: 'ACCOUNT_WITHDRAWAL_ALLOWED', blockers: [] },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    isSubmitting: false,
    canSubmit: true,
    submit: vi.fn(),
    submitError: null,
    resetSubmit: vi.fn(),
  }),
}))

import { SettingsDialog as Dialog, type SettingsDialogProps } from './SettingsDialog'
import type { PwaInstallState } from '@/lib/pwa/usePwaInstall'

const install: PwaInstallState = {
  isInstalled: false, isSuppressed: true, isReady: true, canPrompt: true, isPrompting: false,
  platform: 'chromium', requestInstall: vi.fn(), dismiss: vi.fn(),
}
function SettingsDialog(props: Omit<SettingsDialogProps, 'install'>) {
  return createElement(Dialog, { ...props, install })
}
beforeEach(() => {
  install.platform = 'chromium'
  install.isInstalled = false
  vi.mocked(install.requestInstall).mockReset().mockResolvedValue('accepted')
})

const currentUser: CurrentUser = {
  id: '99999999-9999-4999-8999-999999999998',
  email: 'settings@test.com',
  name: '설정 사용자',
  profileImageUrl: null,
}

afterEach(() => cleanup())

describe('SettingsDialog', () => {
  it('opens the native install prompt from Download even when promotion was dismissed', async () => {
    render(createElement(SettingsDialog, {
      open: true, onClose: vi.fn(), returnFocusRef: { current: null },
      currentUser, isLoggingOut: false, onLogout: vi.fn(),
    }))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '다운로드' })) })
    expect(install.requestInstall).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: '앱 설치 안내' })).toBeNull()
  })

  it('shows the Safari Dock guide over settings when native installation is unavailable', async () => {
    install.platform = 'mac-safari'
    vi.mocked(install.requestInstall).mockResolvedValue('unavailable')
    render(createElement(SettingsDialog, {
      open: true, onClose: vi.fn(), returnFocusRef: { current: null },
      currentUser, isLoggingOut: false, onLogout: vi.fn(),
    }))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: '다운로드' })) })
    expect(screen.getByRole('dialog', { name: 'Dock에 추가하기' })).toBeTruthy()
    expect(screen.getByText('공유 버튼').tagName).toBe('STRONG')
    expect(screen.getByRole('dialog', { name: '설정' })).toBeTruthy()
  })

  it('disables Download when already running as an installed app', () => {
    install.isInstalled = true
    render(createElement(SettingsDialog, {
      open: true, onClose: vi.fn(), returnFocusRef: { current: null },
      currentUser, isLoggingOut: false, onLogout: vi.fn(),
    }))
    const button = screen.getByRole('button', { name: '설치됨' })
    expect(button.hasAttribute('disabled')).toBe(true)
    fireEvent.click(button)
    expect(install.requestInstall).not.toHaveBeenCalled()
  })

  it('composes all three real panel slots and resets to account on reopen', () => {
    const view = render(createElement(SettingsDialog, {
      open: true,
      onClose: vi.fn(),
      returnFocusRef: { current: null },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))

    const settingsBackdrop = screen.getByTestId('settings-dialog-backdrop')
    expect(settingsBackdrop.parentElement).toBe(document.body)
    expect(view.container.contains(settingsBackdrop)).toBe(false)
    expect(screen.getByText('계정 패널')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: '구독' }))
    expect(screen.getByText('구독 패널')).toBeTruthy()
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

  it('keeps the parent open while trapping child focus and returning focus after Escape', async () => {
    const onClose = vi.fn()
    const settingsTrigger = document.createElement('button')
    settingsTrigger.textContent = '설정 열기'
    document.body.append(settingsTrigger)
    settingsTrigger.focus()

    const view = render(createElement(SettingsDialog, {
      open: true,
      onClose,
      returnFocusRef: { current: settingsTrigger },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: '설정 닫기' })))
    fireEvent.click(screen.getByRole('button', { name: '회원탈퇴 확인 열기' }))
    const parentDialog = screen.getByRole('dialog', { name: '설정' })
    const childDialog = screen.getByRole('dialog', { name: '회원탈퇴' })
    expect(parentDialog).toBeTruthy()

    const childButtons = within(childDialog).getAllByRole('button')
    childButtons.at(-1)?.focus()
    fireEvent.keyDown(childButtons.at(-1)!, { key: 'Tab' })
    expect(document.activeElement).toBe(childButtons[0])

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '회원탈퇴' })).toBeNull())
    expect(screen.getByRole('dialog', { name: '설정' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '회원탈퇴 확인 열기' }))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
    view.rerender(createElement(SettingsDialog, {
      open: false,
      onClose,
      returnFocusRef: { current: settingsTrigger },
      currentUser,
      isLoggingOut: false,
      onLogout: vi.fn(),
    }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '설정' })).toBeNull())
    expect(document.activeElement).toBe(settingsTrigger)
    settingsTrigger.remove()
  })
})


it('hides connected apps by default and exposes it only with an explicit flag', () => {
  vi.stubEnv('NEXT_PUBLIC_MCP_ENABLED', '')
  const props = { open: true, onClose: vi.fn(), returnFocusRef: { current: null }, currentUser, isLoggingOut: false, onLogout: vi.fn() }
  const view = render(createElement(SettingsDialog, props))
  expect(screen.queryByRole('tab', { name: '연결된 앱' })).toBeNull()
  vi.stubEnv('NEXT_PUBLIC_MCP_ENABLED', 'true')
  view.rerender(createElement(SettingsDialog, props))
  fireEvent.click(screen.getByRole('tab', { name: '연결된 앱' }))
  expect(screen.getByText('연결된 앱 패널')).toBeTruthy()
  vi.unstubAllEnvs()
})
