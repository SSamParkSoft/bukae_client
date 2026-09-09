// @vitest-environment jsdom

import { createElement, type ComponentProps } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { PageState } from './PageState'
import { PageLoadingState } from '@/components/loading/PageLoadingState'
import { PageErrorState } from '@/components/errors/PageErrorState'

afterEach(cleanup)

it('anchors a page state to the shell viewport, not an arbitrary minimum-height box', () => {
  const props: ComponentProps<typeof PageState> = { children: createElement('p', null, 'state') }
  const { container } = render(createElement('div', { className: 'relative', 'data-testid': 'viewport' },
    createElement('main', null, createElement('div', { className: 'pt-10' }, createElement(PageState, props))),
  ))
  const state = container.querySelector('[data-page-state]')
  expect(state?.className).toContain('absolute inset-0')
  expect(state?.closest('.relative')).toBe(screen.getByTestId('viewport'))
  expect(state?.className).toContain('overflow-y-auto')
  expect(state?.className).not.toMatch(/min-h-\[|translate-y|pb-32/)
  expect(container.querySelector('[data-page-state-content]')?.className).toContain('m-auto')
})

it('uses the same centered frame for page loading and errors while preserving content', () => {
  const { container, rerender } = render(createElement(PageLoadingState, { label: '불러오는 중', stageLabel: '잠시 기다려주세요', size: 160 }))
  expect(screen.getByRole('status').textContent).toContain('불러오는 중')
  expect(screen.getByText('잠시 기다려주세요')).toBeTruthy()
  expect(screen.getByRole('img').getAttribute('width')).toBe('160')
  const loadingFrame = container.querySelector('[data-page-state]')?.className
  const errorProps: ComponentProps<typeof PageState> = { children: createElement(PageErrorState, { title: '조회 실패' }) }
  rerender(createElement(PageState, errorProps))
  expect(container.querySelector('[data-page-state]')?.className).toBe(loadingFrame)
  expect(screen.getByRole('heading', { name: '조회 실패' })).toBeTruthy()
})
