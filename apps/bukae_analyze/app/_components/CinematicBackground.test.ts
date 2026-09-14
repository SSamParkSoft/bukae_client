// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CinematicBackground } from './CinematicBackground'

vi.mock('./Ferrofluid', () => ({
  default: (props: Record<string, unknown>) =>
    createElement('div', {
      'data-testid': 'ferrofluid',
      'data-props': JSON.stringify(props)
    })
}))

afterEach(cleanup)

describe('CinematicBackground', () => {
  it('renders the full-screen interactive Ferrofluid without a video element', () => {
    const { container } = render(createElement(CinematicBackground))
    const background = container.firstElementChild
    const props = JSON.parse(screen.getByTestId('ferrofluid').dataset.props ?? '{}')

    expect(container.querySelector('video')).toBeNull()
    expect(background?.className).toContain('fixed inset-0')
    expect(background?.className).toContain('pointer-events-none')
    expect(props).toMatchObject({
      className: 'h-full w-full opacity-40 brightness-[0.6]',
      colors: ['#ffffff', '#ffffff', '#ffffff'],
      dpr: 1,
      speed: 0.2,
      scale: 1.6,
      turbulence: 1,
      fluidity: 0.1,
      rimWidth: 0.25,
      sharpness: 2.0,
      shimmer: 1.75,
      glow: 1.1,
      flowDirection: 'down',
      opacity: 0.7,
      mouseInteraction: true,
      mouseStrength: 1,
      mouseRadius: 0.2
    })
  })
})
