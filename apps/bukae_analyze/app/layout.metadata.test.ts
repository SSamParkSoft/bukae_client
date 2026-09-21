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
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, OG_IMAGE_PATH, PAGE_TITLE_SUFFIX, SITE_NAME } from '@/lib/seo'

describe('page title metadata contract', () => {
  it('keeps the exact root, template, and reference title contract', () => {
    expect(DEFAULT_TITLE).toBe('Bukae(부캐) | AI 숏폼 레퍼런스 분석과 기획인사이트')
    expect(PAGE_TITLE_SUFFIX).toBe('Bukae(부캐)')
    expect(rootMetadata.title).toEqual({
      default: 'Bukae(부캐) | AI 숏폼 레퍼런스 분석과 기획인사이트',
      template: '%s | Bukae(부캐)',
    })
    expect(rootMetadata.openGraph?.title).toBe(
      'Bukae(부캐) | AI 숏폼 레퍼런스 분석과 기획인사이트'
    )
    expect(rootMetadata.twitter?.title).toBe(
      'Bukae(부캐) | AI 숏폼 레퍼런스 분석과 기획인사이트'
    )
    expect(rootMetadata.description).toBe(DEFAULT_DESCRIPTION)
    expect(rootMetadata.keywords).toEqual(
      expect.arrayContaining([
        'qnzo',
        '부캐서비스',
        '부캐 서비스',
        '레퍼런스 분석 서비스',
        '숏폼 레퍼런스 분석',
        '쇼츠 레퍼런스 분석',
        '릴스 분석',
      ])
    )
    expect(rootMetadata.keywords).not.toEqual(expect.arrayContaining(['쇼츠 자동화', 'AI 촬영가이드']))
    expect(OG_IMAGE_PATH).toBe('/og/landing.png')
    expect(referenceMetadata.title).toBe('레퍼런스 분석')
    expect(SITE_NAME).toBe('Bukae')
  })
})
