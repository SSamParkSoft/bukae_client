// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PageErrorState } from './PageErrorState'

afterEach(cleanup)

it('prevents duplicate recovery clicks while the action is pending', () => {
  const onClick = vi.fn()
  render(createElement(PageErrorState, { title: '분석 결과를 완성하지 못했어요', actions: [{ label: '분석 요청 중…', onClick, pending: true }, { label: '목록으로', href: '/projects', variant: 'secondary' }] }))
  const button = screen.getByRole('button', { name: '분석 요청 중…' })
  expect(button.getAttribute('aria-busy')).toBe('true')
  fireEvent.click(button)
  expect(onClick).not.toHaveBeenCalled()
  expect(screen.getByRole('link', { name: '목록으로' }).getAttribute('href')).toBe('/projects')
})
