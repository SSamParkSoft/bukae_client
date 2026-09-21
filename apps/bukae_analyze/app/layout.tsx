import './globals.css'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { CinematicBackground } from '@/app/_components/CinematicBackground'
import { MobileHandoffPcTracker } from '@/app/_components/MobileHandoffPcTracker'
import { QueryProvider } from '@/app/_components/QueryProvider'
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  OG_IMAGE_PATH,
  PAGE_TITLE_SUFFIX,
  SITE_NAME,
  SITE_URL,
} from '@/lib/seo'

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
const naverSiteVerification = process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: 'Bukae(부캐)',
    statusBarStyle: 'default',
  },
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${PAGE_TITLE_SUFFIX}`,
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    'Bukae',
    'Bukae(부캐)',
    '부캐',
    'qnzo',
    '부캐서비스',
    '부캐 서비스',
    'AI 숏폼 레퍼런스 분석',
    '숏폼 레퍼런스 분석',
    '쇼츠 레퍼런스 분석',
    '레퍼런스 분석 서비스',
    '숏폼 기획',
    '기획인사이트',
    '콘텐츠 기획',
    '콘텐츠 아이디어',
    '숏폼 분석',
    '영상 분석',
    '유튜브 분석',
    '인스타 분석',
    '릴스 분석',
    '틱톡 분석',
    '레퍼런스 영상 분석',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    url: '/',
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: OG_IMAGE_PATH,
        width: 1200,
        height: 630,
        alt: 'Bukae(부캐) AI 숏폼 레퍼런스 분석과 기획인사이트',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [OG_IMAGE_PATH],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  verification: {
    ...(googleSiteVerification ? { google: googleSiteVerification } : {}),
    ...(naverSiteVerification
      ? { other: { 'naver-site-verification': naverSiteVerification } }
      : {}),
  },
  icons: {
    apple: [{ url: '/icons/apple-touch-icon.png?v=5', sizes: '180x180', type: 'image/png' }],
    icon: [
      {
        url: '/favicon.png',
        sizes: '96x96',
        type: 'image/png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/favicon-light.png',
        sizes: '96x96',
        type: 'image/png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/bukae_favicon_dark.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/bukae_favicon_light.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        media: '(prefers-color-scheme: dark)',
      },
    ],
  },
}

export const viewport: Viewport = {
  themeColor: '#17171b',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {process.env.NODE_ENV === 'development' && !process.env.E2E_ANALYZE_PORT ? (
          <Script
            src="//unpkg.com/react-grab/dist/index.global.js"
            crossOrigin="anonymous"
            strategy="beforeInteractive"
          />
        ) : null}
      </head>
      <body>
        <CinematicBackground />
        <QueryProvider>{children}</QueryProvider>
        <MobileHandoffPcTracker />
        <Script
          src="https://t1.kakaocdn.net/kakao_js_sdk/2.7.6/kakao.min.js"
          strategy="afterInteractive"
        />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
