'use client'

import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

interface UseDialogFocusOptions {
  open: boolean
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
  inertBackground?: boolean
}

export function useDialogFocus({
  open,
  onClose,
  returnFocusRef,
  initialFocusRef,
  inertBackground = false,
}: UseDialogFocusOptions) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    const returnFocusElement = returnFocusRef.current
    document.body.style.overflow = 'hidden'

    // A portal's own body child must remain interactive; only its background is inert.
    const background = inertBackground
      ? Array.from(document.body.children).filter((node): node is HTMLElement => node instanceof HTMLElement && !node.contains(dialogRef.current))
      : []
    const previousInert = background.map((node) => node.inert)
    background.forEach((node) => { node.inert = true })

    const focusable = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [],
    )
    const frame = window.requestAnimationFrame(() => {
      const initialFocusElement = initialFocusRef?.current ?? focusable()[0]
      initialFocusElement?.focus()
    })
    const handleKeyDown = (event: KeyboardEvent) => {
      const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'))
      if (dialogs.at(-1) !== dialogRef.current) return
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const items = focusable()
      if (!items.length) {
        event.preventDefault()
        return
      }

      const first = items[0]
      const last = items.at(-1)
      if (!first || !last) return

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleKeyDown)
      background.forEach((node, index) => { node.inert = previousInert[index] })
      document.body.style.overflow = previousOverflow
      returnFocusElement?.focus()
    }
  }, [inertBackground, initialFocusRef, onClose, open, returnFocusRef])

  return dialogRef
}
