// @vitest-environment jsdom

import { createElement, Fragment, type FormEvent, type ReactNode, type RefObject } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  mode: 'success' as 'success' | 'pending' | 'failure',
  reducedMotion: false,
  finishPending: null as (() => void) | null,
  onSubmittedId: '00000000-0000-4000-8000-000000000010',
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children),
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('div', props, children),
    section: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => createElement('section', props, children),
  },
  useReducedMotion: () => mocks.reducedMotion,
}))

vi.mock('./ReferenceSubmissionForm', () => ({
  ReferenceSubmissionForm: ({
    onSubmitted,
    onSubmittingChange,
    firstInputRef,
  }: {
    onSubmitted: (referenceAnalysisId: string) => void
    onSubmittingChange?: (isSubmitting: boolean) => void
    firstInputRef?: RefObject<HTMLInputElement | null>
  }) => createElement(
    'form',
    {
      onSubmit: (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (mocks.mode === 'pending') {
          onSubmittingChange?.(true)
          mocks.finishPending = () => onSubmittingChange?.(false)
          return
        }
        if (mocks.mode === 'success') onSubmitted(mocks.onSubmittedId)
      },
    },
    createElement('input', { ref: firstInputRef, placeholder: '레퍼런스 URL' }),
    createElement('button', { type: 'submit' }, '제출'),
  ),
}))

import { ReferenceSubmissionModal } from './ReferenceSubmissionModal'

afterEach(() => {
  cleanup()
  document.body.style.overflow = ''
  mocks.mode = 'success'
  mocks.reducedMotion = false
  mocks.finishPending = null
})

function renderModal(onClose = vi.fn(), onSubmitted = vi.fn()) {
  const trigger = document.createElement('button')
  trigger.type = 'button'
  trigger.textContent = '레퍼런스 인텔리전스로 분석 시작하기'
  document.body.append(trigger)
  trigger.focus()
  const returnFocusRef = { current: trigger }
  const view = render(createElement(ReferenceSubmissionModal, {
    open: true,
    returnFocusRef,
    onClose,
    onSubmitted,
  }))
  return { onClose, onSubmitted, returnFocusRef, trigger, view }
}

describe('ReferenceSubmissionModal', () => {
  it('exposes dialog semantics and focuses the first input', async () => {
    renderModal()

    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: '레퍼런스 분석 시작' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByPlaceholderText('레퍼런스 URL')))
  })

  it('shows the duration-based credit table from the help control', () => {
    renderModal()

    const help = screen.getByRole('button', { name: '레퍼런스 분석 크레딧 안내' })
    fireEvent.focus(help)

    expect(screen.getByRole('tooltip').textContent).toContain('1분 이하')
    expect(screen.getByRole('tooltip').textContent).toContain('200 크레딧')
    expect(screen.getByRole('tooltip').textContent).toContain('2분 이하')
    expect(screen.getByRole('tooltip').textContent).toContain('250 크레딧')
    expect(screen.getByRole('tooltip').textContent).toContain('3분 이하')
    expect(screen.getByRole('tooltip').textContent).toContain('300 크레딧')
    expect(screen.getByRole('tooltip').textContent).toContain('3분 초과 영상은 분석할 수 없어요.')
  })

  it('closes from Escape, X, and backdrop but not the panel', () => {
    const { onClose } = renderModal()
    const panel = screen.getByRole('dialog')

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 모달 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('reference-submission-modal-backdrop'))
    fireEvent.mouseDown(panel)

    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('blocks all close paths while submitting and navigates only on success', () => {
    mocks.mode = 'pending'
    const { onClose, onSubmitted } = renderModal()
    fireEvent.submit(screen.getByRole('button', { name: '제출' }).closest('form')!)

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: '레퍼런스 분석 모달 닫기' }))
    fireEvent.mouseDown(screen.getByTestId('reference-submission-modal-backdrop'))
    expect(onClose).not.toHaveBeenCalled()
    expect(onSubmitted).not.toHaveBeenCalled()

    mocks.finishPending?.()
    cleanup()
    mocks.mode = 'success'
    const next = renderModal(onClose, onSubmitted)
    fireEvent.submit(screen.getByRole('button', { name: '제출' }).closest('form')!)

    expect(onSubmitted).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000010')
    expect(next.returnFocusRef.current).toBe(next.trigger)
  })

  it('restores trigger focus when closed and supports reduced motion', async () => {
    mocks.reducedMotion = true
    const { onClose, trigger, view } = renderModal()
    view.rerender(createElement(ReferenceSubmissionModal, {
      open: false,
      returnFocusRef: { current: trigger },
      onClose,
      onSubmitted: vi.fn(),
    }))

    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})
