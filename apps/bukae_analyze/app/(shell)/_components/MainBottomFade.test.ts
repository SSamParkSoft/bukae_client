// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MainBottomFade } from './MainBottomFade'

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }))
vi.mock('next/navigation', () => ({ usePathname }))

afterEach(cleanup)

describe('MainBottomFade', () => {
  it.each(['/', '/projects', '/my-page'])('does not cover the bottom content on %s', (pathname) => {
    usePathname.mockReturnValue(pathname)
    render(createElement(MainBottomFade))
    expect(screen.queryByTestId('main-bottom-fade')).toBeNull()
  })

  it('keeps the fade on the reference page', () => {
    usePathname.mockReturnValue('/reference')
    render(createElement(MainBottomFade))
    expect(screen.getByTestId('main-bottom-fade')).toBeTruthy()
  })
})
