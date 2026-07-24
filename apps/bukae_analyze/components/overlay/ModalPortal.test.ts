// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ModalPortal } from './ModalPortal'

afterEach(() => cleanup())

describe('ModalPortal', () => {
  it('renders its children as a direct child of document.body', () => {
    const view = render(createElement(
      ModalPortal,
      null,
      createElement('div', { 'data-testid': 'portal-child' }, 'portal content'),
    ))

    const child = screen.getByTestId('portal-child')
    expect(child.parentElement).toBe(document.body)
    expect(view.container.contains(child)).toBe(false)
  })
})
