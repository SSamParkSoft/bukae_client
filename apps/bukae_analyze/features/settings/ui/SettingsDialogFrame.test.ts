// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SettingsDialogFrame } from './SettingsDialogFrame'

const handlers = vi.hoisted(() => ({ onClose: vi.fn(), onDownload: vi.fn() }))

const panels = {
  account: createElement('div', null, 'account panel'),
  'subscription-credit': createElement('div', null, 'subscription panel'),
  billing: createElement('div', null, 'billing panel'),
}

afterEach(() => {
  cleanup()
  handlers.onClose.mockReset()
  handlers.onDownload.mockReset()
})

describe('SettingsDialogFrame', () => {
  it('switches tabs and exposes dialog semantics', () => {
    render(createElement(SettingsDialogFrame, {
      open: true,
      onClose: handlers.onClose,
      returnFocusRef: { current: null },
      panels,
      onDownload: handlers.onDownload,
    }))

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('tab', { name: '계정' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('account panel')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: '결제 및 청구' }))

    expect(screen.getByRole('tab', { name: '결제 및 청구' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('billing panel')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다운로드' }))
    expect(handlers.onDownload).toHaveBeenCalledOnce()
    expect(screen.getByRole('tab', { name: '결제 및 청구' }).getAttribute('aria-selected')).toBe('true')
  })

  it('closes from Escape, close button, and backdrop but not inside content', () => {
    render(createElement(SettingsDialogFrame, {
      open: true,
      onClose: handlers.onClose,
      returnFocusRef: { current: null },
      panels,
      onDownload: handlers.onDownload,
    }))

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '설정 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('settings-dialog-backdrop'))
    fireEvent.mouseDown(screen.getByText('account panel'))

    expect(handlers.onClose).toHaveBeenCalledTimes(3)
  })

  it('resets to the account tab after reopening', () => {
    const view = render(createElement(SettingsDialogFrame, {
      open: true,
      onClose: handlers.onClose,
      returnFocusRef: { current: null },
      panels,
      onDownload: handlers.onDownload,
    }))

    fireEvent.click(screen.getByRole('tab', { name: '구독 및 크레딧' }))
    view.rerender(createElement(SettingsDialogFrame, {
      open: false,
      onClose: handlers.onClose,
      returnFocusRef: { current: null },
      panels,
      onDownload: handlers.onDownload,
    }))
    view.rerender(createElement(SettingsDialogFrame, {
      open: true,
      onClose: handlers.onClose,
      returnFocusRef: { current: null },
      panels,
      onDownload: handlers.onDownload,
    }))

    expect(screen.getByRole('tab', { name: '계정' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('account panel')).toBeTruthy()
  })
})
