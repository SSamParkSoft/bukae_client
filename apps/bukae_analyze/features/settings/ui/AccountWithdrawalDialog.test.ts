// @vitest-environment jsdom

import { createElement } from 'react'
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
  return {
    check: allowed,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    isSubmitting: false,
    submit: vi.fn().mockResolvedValue(undefined),
    submitError: null,
    ...overrides,
  }
}

function renderDialog(overrides: Record<string, unknown> = {}) {
  const onClose = vi.fn()
  const onWithdrawn = vi.fn()
  useAccountWithdrawal.mockReturnValue(state(overrides))
  render(createElement(AccountWithdrawalDialog, {
    open: true,
    onClose,
    onWithdrawn,
    returnFocusRef: { current: null },
  }))
  return { onClose, onWithdrawn }
}

afterEach(() => cleanup())

describe('AccountWithdrawalDialog', () => {
  it('always explains deletion, credit closure, and legal record retention', () => {
    renderDialog()

    expect(screen.getByText('프로젝트와 분석 결과가 삭제되며 복구할 수 없습니다.')).toBeTruthy()
    expect(screen.getByText('남은 크레딧은 종료되고 현금으로 교환되지 않습니다.')).toBeTruthy()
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
    renderDialog({ submitError: new AccountWithdrawalConflictError(blocked) })

    expect(screen.getByText('활성 구독이 있어요.')).toBeTruthy()
    expect((screen.getByRole('button', { name: '회원탈퇴' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('prevents duplicate submit while the delete request is pending', () => {
    const submit = vi.fn()
    renderDialog({ submit, isSubmitting: true })

    fireEvent.click(screen.getByRole('button', { name: '탈퇴 처리 중' }))
    expect(submit).not.toHaveBeenCalled()
  })

  it('closes through the success callback after a 204 mutation', async () => {
    const { onWithdrawn } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: '회원탈퇴' }))
    await waitFor(() => expect(onWithdrawn).toHaveBeenCalledOnce())
  })
})
