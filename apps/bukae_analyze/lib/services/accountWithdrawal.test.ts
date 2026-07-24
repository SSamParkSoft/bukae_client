import { describe, expect, it, vi } from 'vitest'
import {
  AccountWithdrawalConflictError,
  getWithdrawalCheck,
  withdrawAccount,
} from './accountWithdrawal'

const { apiFetch, throwServiceResponseError } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  throwServiceResponseError: vi.fn(),
}))

vi.mock('./apiClient', () => ({ apiFetch }))
vi.mock('./apiError', async () => {
  const actual = await vi.importActual<typeof import('./apiError')>('./apiError')
  return { ...actual, throwServiceResponseError }
})

describe('account withdrawal service', () => {
  it('maps the authoritative check response', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      allowed: true,
      code: 'ACCOUNT_WITHDRAWAL_ALLOWED',
      blockers: [],
    }), { status: 200 }))

    await expect(getWithdrawalCheck()).resolves.toEqual({
      allowed: true,
      code: 'ACCOUNT_WITHDRAWAL_ALLOWED',
      blockers: [],
    })
  })

  it('preserves parsed blockers from a stale 409 delete response', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      allowed: false,
      code: 'ACCOUNT_WITHDRAWAL_BLOCKED',
      blockers: [{ code: 'PAYMENT_IN_PROGRESS', message: '결제가 진행 중이에요.' }],
    }), { status: 409 }))

    const error = await withdrawAccount().catch((value: unknown) => value)
    expect(error).toBeInstanceOf(AccountWithdrawalConflictError)
    expect((error as AccountWithdrawalConflictError).check.blockers[0]?.code).toBe('PAYMENT_IN_PROGRESS')
  })

  it('accepts only the contract 204 success status', async () => {
    apiFetch.mockResolvedValue(new Response(null, { status: 200 }))
    await expect(withdrawAccount()).rejects.toThrow('회원탈퇴 실패')
  })
})
