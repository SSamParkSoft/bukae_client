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
export const DEFAULT_TITLE = 'Bukae(부캐)'
export const DEFAULT_DESCRIPTION =
  '부캐(Bukae)는 콘텐트럭(contentruck)의 부캐 서비스입니다. 쇼츠 자동화와 영상 분석을 돕습니다.'
export const OG_IMAGE_PATH = '/bukae_shared_kakao.jpg'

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
