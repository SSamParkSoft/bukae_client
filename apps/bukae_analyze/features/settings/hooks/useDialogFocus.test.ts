// @vitest-environment jsdom

import { createElement, type RefObject } from 'react'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDialogFocus } from './useDialogFocus'

function FocusHarness({
  open,
  onClose,
  returnFocusRef,
  initialFocusRef,
  inertBackground,
}: {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
  inertBackground?: boolean
}) {
  const dialogRef = useDialogFocus({ open, onClose, returnFocusRef, initialFocusRef, inertBackground })

  return createElement(
    'div',
    { ref: dialogRef, role: 'dialog', 'aria-modal': 'true' },
    createElement('button', { type: 'button' }, 'first'),
    createElement('input', { 'aria-label': 'initial focus target', ref: initialFocusRef }),
    createElement('button', { type: 'button' }, 'last'),
  )
}

afterEach(() => {
  cleanup()
  document.body.style.overflow = ''
})

describe('useDialogFocus', () => {
  it('focuses the supplied initial target instead of the first dialog control', async () => {
    const initialFocusRef = { current: null }
    render(createElement(FocusHarness, {
      open: true,
      onClose: vi.fn(),
      returnFocusRef: { current: null },
      initialFocusRef,
    }))

    await waitFor(() => expect(document.activeElement).toBe(initialFocusRef.current))
  })

  it('locks body scroll, closes on Escape, and restores focus and overflow', () => {
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    const onClose = vi.fn()
    const returnFocusRef = { current: trigger }
    const view = render(createElement(FocusHarness, {
      open: true,
      onClose,
      returnFocusRef,
    }))

    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()

    view.rerender(createElement(FocusHarness, {
      open: false,
      onClose,
      returnFocusRef,
    }))

    expect(document.body.style.overflow).toBe('')
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('wraps Tab focus inside the dialog', () => {
    const returnFocusRef = { current: null }
    const view = render(createElement(FocusHarness, {
      open: true,
      onClose: vi.fn(),
      returnFocusRef,
    }))
    const buttons = view.getAllByRole('button')

    buttons[1]?.focus()
    fireEvent.keyDown(buttons[1]!, { key: 'Tab' })
    expect(document.activeElement).toBe(buttons[0])

    fireEvent.keyDown(buttons[0]!, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(buttons[1])
  })
  it('makes only the dialog background inert and restores its previous state', () => {
    const background = document.createElement('main')
    const alreadyInert = document.createElement('aside')
    alreadyInert.inert = true
    document.body.append(background, alreadyInert)
    const view = render(createElement(FocusHarness, { open: true, onClose: vi.fn(), returnFocusRef: { current: null }, inertBackground: true }))
    expect(background.inert).toBe(true)
    expect(view.container.inert).not.toBe(true)
    view.unmount()
    expect(background.inert).toBeFalsy()
    expect(alreadyInert.inert).toBe(true)
    background.remove()
    alreadyInert.remove()
  })

})
