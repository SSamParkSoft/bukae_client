// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ReferenceEmbed } from './ReferenceEmbed'

describe('ReferenceEmbed', () => {
  it('renders its supplied source-matched fallback when a platform embed URL is unavailable', () => {
    render(createElement(ReferenceEmbed, {
      platform: 'INSTAGRAM',
      platformVideoId: '',
      fallback: createElement('p', null, 'Instagram 썸네일 fallback'),
    }))

    expect(screen.getByText('Instagram 썸네일 fallback')).toBeTruthy()
  })
})
