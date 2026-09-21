// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import Faq from './Faq'

afterEach(cleanup)

it('starts with the first answer open and keeps at most one answer accessible', () => {
  const { container } = render(<Faq />)
  const toggles = screen.getAllByRole('button')
  const answers = container.querySelectorAll('.faq-answer')
  const expectOpen = (selected: number | null) => {
    toggles.forEach((toggle, index) => {
      expect(toggle.getAttribute('aria-expanded')).toBe(String(index === selected))
      expect(toggle.getAttribute('aria-controls')).toBe(answers[index]?.id)
      expect(answers[index]?.getAttribute('aria-hidden')).toBe(String(index !== selected))
      expect(answers[index]?.hasAttribute('inert')).toBe(index !== selected)
    })
  }

  expect(toggles).toHaveLength(5)
  expectOpen(0)
  fireEvent.click(toggles[1]!)
  expectOpen(1)
  fireEvent.click(toggles[2]!)
  expectOpen(2)
  fireEvent.click(toggles[2]!)
  expectOpen(null)
  fireEvent.click(toggles[0]!)
  expectOpen(0)
})
