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
export const DEFAULT_TITLE = '부캐 Bukae | 쇼츠 자동화·영상 분석'
export const DEFAULT_DESCRIPTION =
  '부캐(Bukae)는 콘텐트럭(contentruck)이 만드는 쇼츠 자동화 서비스입니다. 유튜브·인스타·틱톡 영상 분석으로 AI 기획안과 촬영가이드를 제공합니다.'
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
