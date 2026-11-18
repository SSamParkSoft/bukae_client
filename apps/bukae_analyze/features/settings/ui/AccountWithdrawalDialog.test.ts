// @vitest-environment jsdom

import { createElement, useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountWithdrawalConflictError } from '@/lib/services/accountWithdrawal'
import type { AccountWithdrawalCheck } from '@/lib/types/domain/accountWithdrawal'

const { useAccountWithdrawal } = vi.hoisted(() => ({ useAccountWithdrawal: vi.fn() }))
vi.mock('@/features/settings/hooks/useAccountWithdrawal', () => ({ useAccountWithdrawal }))

import { AccountWithdrawalDialog } from './AccountWithdrawalDialog'

const allowed: AccountWithdrawalCheck = {
  allowed: true,
  code: 'ACCOUNT_WITHDRAWAL_ALLOWED',
  blockers: [],
}
const blocked: AccountWithdrawalCheck = {
  allowed: false,
  code: 'ACCOUNT_WITHDRAWAL_BLOCKED',
  blockers: [{ code: 'ACTIVE_SUBSCRIPTION', message: '활성 구독이 있어요.' }],
}

function state(overrides: Record<string, unknown> = {}) {
  const check = Object.prototype.hasOwnProperty.call(overrides, 'check')
    ? overrides.check as AccountWithdrawalCheck | null
    : allowed
  return {
    check,
    latestCheck: check,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    isSubmitting: false,
    canSubmit: true,
    submit: vi.fn().mockResolvedValue(undefined),
    submitError: null,
    resetSubmit: vi.fn(),
    ...overrides,
  }
}

function renderDialog(overrides: Record<string, unknown> = {}) {
  const onClose = vi.fn()
  const onWithdrawn = vi.fn()
  useAccountWithdrawal.mockReturnValue(state(overrides))
  render(createElement(AccountWithdrawalDialog, {
    open: true,
    expectedUserId: '99999999-9999-4999-8999-999999999990',
    onClose,
    onWithdrawn,
    returnFocusRef: { current: null },
  }))
  return { onClose, onWithdrawn }
}

afterEach(() => cleanup())

describe('AccountWithdrawalDialog', () => {
  it('always explains deletion, access closure, and legal record retention', () => {
    renderDialog()

    expect(screen.getByText('프로젝트와 분석 결과가 삭제되며 복구할 수 없습니다.')).toBeTruthy()
    expect(screen.getByText('계정의 서비스 이용 권한은 즉시 종료됩니다.')).toBeTruthy()
    expect(screen.getByText('결제 및 환불 법정 보존 기록은 별도로 보관될 수 있습니다.')).toBeTruthy()
    expect(screen.getByRole('button', { name: '회원탈퇴' })).toBeTruthy()
  })

  it('disables withdrawal while blocked and lists the server blocker', () => {
    renderDialog({ check: blocked })

    expect(screen.getByText('현재는 회원탈퇴를 진행할 수 없습니다.')).toBeTruthy()
    expect(screen.getByText('활성 구독이 있어요.')).toBeTruthy()
    expect((screen.getByRole('button', { name: '회원탈퇴' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('offers retry when the authoritative check fails', () => {
    const refetch = vi.fn()
    renderDialog({ check: null, isError: true, refetch })

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(refetch).toHaveBeenCalledOnce()
    expect((screen.getByRole('button', { name: '회원탈퇴' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('replaces an allowed check with the latest 409 blockers', () => {
    renderDialog({
      submitError: new AccountWithdrawalConflictError(blocked),
      latestCheck: blocked,
    })

    expect(screen.getByText('활성 구독이 있어요.')).toBeTruthy()
    expect((screen.getByRole('button', { name: '회원탈퇴' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('prevents duplicate submit with one deferred delete request', async () => {
    let resolveDelete!: () => void
    const deferredDelete = new Promise<void>((resolve) => {
      resolveDelete = resolve
    })
    const deleteRequest = vi.fn()
    const onWithdrawn = vi.fn()
    useAccountWithdrawal.mockImplementation(() => {
      const [isSubmitting, setIsSubmitting] = useState(false)
      return state({
        isSubmitting,
        submit: () => {
          deleteRequest()
          setIsSubmitting(true)
          return deferredDelete
        },
      })
    })
    render(createElement(AccountWithdrawalDialog, {
      open: true,
      expectedUserId: '99999999-9999-4999-8999-999999999990',
      onClose: vi.fn(),
      onWithdrawn,
      returnFocusRef: { current: null },
    }))

    const button = screen.getByRole('button', { name: '회원탈퇴' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(deleteRequest).toHaveBeenCalledOnce()

    resolveDelete()
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledOnce())
  })

  it('keeps one pending delete across Escape close and immediate reopen', async () => {
    let resolveDelete!: () => void
    const deferredDelete = new Promise<void>((resolve) => {
      resolveDelete = resolve
    })
    const deleteRequest = vi.fn()
    const onClose = vi.fn()
    const onWithdrawn = vi.fn()
    useAccountWithdrawal.mockImplementation(() => {
      const [isSubmitting, setIsSubmitting] = useState(false)
      return state({
        isSubmitting,
        submit: () => {
          deleteRequest()
          setIsSubmitting(true)
          return deferredDelete
        },
      })
    })
    const view = render(createElement(AccountWithdrawalDialog, {
      open: true,
      expectedUserId: '99999999-9999-4999-8999-999999999990',
      onClose,
      onWithdrawn,
      returnFocusRef: { current: null },
    }))

    fireEvent.click(screen.getByRole('button', { name: '회원탈퇴' }))
    await waitFor(() => expect(screen.getByRole('button', { name: '탈퇴 처리 중' })).toBeTruthy())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()

    view.rerender(createElement(AccountWithdrawalDialog, {
      open: false,
      expectedUserId: '99999999-9999-4999-8999-999999999990',
      onClose,
      onWithdrawn,
      returnFocusRef: { current: null },
    }))
    view.rerender(createElement(AccountWithdrawalDialog, {
      open: true,
      expectedUserId: '99999999-9999-4999-8999-999999999990',
      onClose,
      onWithdrawn,
      returnFocusRef: { current: null },
    }))

    const reopenedButton = screen.getByRole('button', { name: '탈퇴 처리 중' }) as HTMLButtonElement
    expect(reopenedButton.disabled).toBe(true)
    fireEvent.click(reopenedButton)
    expect(deleteRequest).toHaveBeenCalledOnce()

    resolveDelete()
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledOnce())
  })

  it('closes through the success callback after a 204 mutation', async () => {
    const { onWithdrawn } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: '회원탈퇴' }))
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledOnce())
  })

  it('handles a rejected mutation from the click path without an unhandled rejection', async () => {
    const submit = vi.fn().mockRejectedValue(new Error('network'))
    const { onWithdrawn } = renderDialog({ submit })

    fireEvent.click(screen.getByRole('button', { name: '회원탈퇴' }))
    await waitFor(() => expect(submit).toHaveBeenCalledOnce())
    expect(onWithdrawn).not.toHaveBeenCalled()
  })
})
