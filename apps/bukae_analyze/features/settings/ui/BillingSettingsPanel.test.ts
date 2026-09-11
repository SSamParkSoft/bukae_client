// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { BillingTransactionList, BillingTransactionDetail } = vi.hoisted(() => ({
  BillingTransactionList: vi.fn(({ onSelect }: { onSelect: (id: string) => void }) => (
    createElement('button', { type: 'button', onClick: () => onSelect('transaction-1') }, '결제 행')
  )),
  BillingTransactionDetail: vi.fn(({ onBack }: { onBack: () => void }) => (
    createElement('button', { type: 'button', onClick: onBack }, '뒤로')
  )),
}))

vi.mock('@/features/billing/ui/BillingTransactionList', () => ({ BillingTransactionList }))
vi.mock('@/features/billing/ui/BillingTransactionDetail', () => ({ BillingTransactionDetail }))

import { BillingSettingsPanel } from './BillingSettingsPanel'

afterEach(() => {
  cleanup()
  BillingTransactionList.mockClear()
  BillingTransactionDetail.mockClear()
})

describe('BillingSettingsPanel', () => {
  it('keeps list and detail in the same pane and supports back', () => {
    render(createElement(BillingSettingsPanel))
    expect(screen.getByText('모든 결제내역을 확인할 수 있습니다.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '결제 행' }))
    expect(screen.getByRole('button', { name: '뒤로' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }))
    expect(screen.getByRole('button', { name: '결제 행' })).toBeTruthy()
  })
})
