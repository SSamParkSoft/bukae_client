// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AdvancedGenerationPanel } from './AdvancedGenerationPanel'

describe('AdvancedGenerationPanel', () => {
  it('does not expose the removed benchmark direct-generation entry point', () => {
    render(createElement(AdvancedGenerationPanel))
    expect(screen.queryByRole('button')).toBeNull()
  })
})
