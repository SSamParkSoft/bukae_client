// @vitest-environment jsdom

import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/app/_components/AnalyzeHomeHeroCopy', () => ({
  AnalyzeHomeHeroCopy: () => createElement('p', null, 'hero'),
}))
vi.mock('@/app/_components/AnalyzeHomeBenchmarkSubmission', () => ({
  AnalyzeHomeBenchmarkSubmission: () => createElement('p', null, 'submission'),
}))
vi.mock('@/app/_components/AnalyzeHomeStorageReset', () => ({
  AnalyzeHomeStorageReset: () => null,
}))
vi.mock('@/app/_components/SeoStructuredData', () => ({
  SeoStructuredData: () => null,
}))
vi.mock('@/app/_components/HomeEntrance', () => ({
  HomeEntrance: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}))

import AnalyzeHomePage from './page'

afterEach(() => cleanup())

describe('AnalyzeHomePage footer flow', () => {
  it('keeps the home content region at least one viewport before the footer', () => {
    render(createElement(AnalyzeHomePage))

    const footer = screen.getByRole('contentinfo')
    const content = footer.previousElementSibling as HTMLElement
    expect(content.className).toContain('min-h-dvh')
    expect(content.className).toContain('flex-1')
    expect(content.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
