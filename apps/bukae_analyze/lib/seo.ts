import type { Metadata } from 'next'

const FALLBACK_SITE_URL = 'https://www.bukae.co.kr'

function normalizeSiteUrl(value: string | undefined): string {
  if (!value) return FALLBACK_SITE_URL

  const withProtocol = /^https?:\/\//.test(value) ? value : `https://${value}`

  try {
    const url = new URL(withProtocol)
    return url.origin
  } catch {
    return FALLBACK_SITE_URL
  }
}

export const SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.VERCEL_PROJECT_PRODUCTION_URL ??
    process.env.VERCEL_URL
)

export const SITE_NAME = 'Bukae'
export const PAGE_TITLE_SUFFIX = 'Bukae(부캐)'
export const DEFAULT_TITLE = 'Bukae(부캐) | AI 숏폼 레퍼런스 분석과 기획인사이트'
export const DEFAULT_DESCRIPTION =
  '저장만 해둔 레퍼런스, 이제 내 콘텐츠 기획으로. 유튜브·인스타그램·틱톡 영상을 AI로 분석하고, 레퍼런스 사이에서 새로운 기획인사이트를 찾아보세요.'
export const OG_IMAGE_PATH = '/og/landing.png'

export function getAbsoluteUrl(path = '/'): string {
  return new URL(path, SITE_URL).toString()
}

export const noIndexMetadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}
