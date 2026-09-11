import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SeoStructuredData } from './SeoStructuredData'
import MobilePreviewPage from '../mobile-preview/page'

vi.mock('../mobile-preview/MobilePreviewLanding', () => ({
  MobilePreviewLanding: () => null,
}))

describe('Safari-compatible structured data', () => {
  it.each([
    ['site', SeoStructuredData, ['Organization', 'WebSite', 'SoftwareApplication']],
    ['mobile preview', MobilePreviewPage, ['SoftwareApplication', 'FAQPage']],
  ] as const)('%s exposes a context on every JSON-LD script root', (_, Component, types) => {
    const html = renderToStaticMarkup(React.createElement(Component))
    const scripts = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    const entries = scripts.map((match) => JSON.parse(match[1]))

    expect(entries.length).toBeGreaterThan(0)
    for (const entry of entries) {
      // Safari reads @context directly from the script root, even for arrays.
      expect(Array.isArray(entry)).toBe(false)
      expect(entry['@context']).toBe('https://schema.org')
      expect(entry['@context'].toLowerCase()).toBe('https://schema.org')
    }
    expect(entries.map((entry) => entry['@type'])).toEqual(types)
    const faq = entries.find((entry) => entry['@type'] === 'FAQPage')
    if (faq) {
      expect(faq.mainEntity.length).toBeGreaterThan(0)
      expect(faq.mainEntity[0].acceptedAnswer.text).toBeTruthy()
    }
  })
})
