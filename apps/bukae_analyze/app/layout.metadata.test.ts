import { describe, expect, it, vi } from 'vitest'

vi.mock('@vercel/analytics/next', () => ({
  Analytics: () => null,
}))

vi.mock('@vercel/speed-insights/next', () => ({
  SpeedInsights: () => null,
}))

vi.mock('next/script', () => ({
  default: () => null,
}))

vi.mock('@/app/_components/CinematicBackground', () => ({
  CinematicBackground: () => null,
}))

vi.mock('@/app/_components/MobileHandoffPcTracker', () => ({
  MobileHandoffPcTracker: () => null,
}))

vi.mock('@/app/_components/QueryProvider', () => ({
  QueryProvider: () => null,
}))

vi.mock('@/features/referenceIntelligence/ui/ReferenceIntelligencePage', () => ({
  ReferenceIntelligencePage: () => null,
}))

import { metadata as rootMetadata } from './layout'
import { metadata as referenceMetadata } from './(shell)/reference/page'
import { DEFAULT_TITLE, PAGE_TITLE_SUFFIX, SITE_NAME } from '@/lib/seo'

describe('page title metadata contract', () => {
  it('keeps the exact root, template, and reference title contract', () => {
    expect(DEFAULT_TITLE).toBe('Bukae(부캐)')
    expect(PAGE_TITLE_SUFFIX).toBe('Bukae(부캐)')
    expect(rootMetadata.title).toEqual({
      default: 'Bukae(부캐)',
      template: '%s | Bukae(부캐)',
    })
    expect(rootMetadata.openGraph?.title).toBe('Bukae(부캐)')
    expect(rootMetadata.twitter?.title).toBe('Bukae(부캐)')
    expect(referenceMetadata.title).toBe('레퍼런스 분석')
    expect(SITE_NAME).toBe('Bukae')
  })
})
