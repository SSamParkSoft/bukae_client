import type { Metadata } from 'next'
import { MobilePreviewLanding } from './MobilePreviewLanding'
import { getAbsoluteUrl, OG_IMAGE_PATH, SITE_NAME } from '@/lib/seo'

const title = 'Bukae(부캐) - AI 숏폼 영상 기획 서비스'
const description =
  'Bukae(부캐)는 레퍼런스 영상을 분석해 숏폼 기획안과 촬영 가이드를 만드는 AI 영상 기획 서비스입니다. 모바일에서는 카카오톡으로 링크를 받아 PC에서 이어서 시작할 수 있습니다.'

const faqItems = [
  {
    question: 'Bukae(부캐)는 어떤 서비스인가요?',
    answer:
      'Bukae(부캐)는 레퍼런스 영상을 분석해 숏폼 기획안과 촬영 가이드를 만드는 AI 영상 기획 서비스입니다.',
  },
  {
    question: '레퍼런스 영상을 그대로 따라 만드나요?',
    answer:
      '아니요. 레퍼런스의 흐름과 구성 포인트를 참고하되, 사용자의 주제, 제품, 장소, 타깃에 맞게 새로운 기획으로 바꿉니다.',
  },
  {
    question: '어떤 영상에 활용할 수 있나요?',
    answer:
      '릴스, 쇼츠, 틱톡처럼 짧은 숏폼 영상 기획에 활용할 수 있습니다. 제품 소개, 장소 소개, 후기, 정보 전달형 콘텐츠에 적합합니다.',
  },
  {
    question: '모바일에서도 사용할 수 있나요?',
    answer:
      '현재 Bukae(부캐)의 영상 분석과 기획 생성 기능은 PC 환경에서 가장 안정적으로 사용할 수 있습니다. 모바일에서는 PC로 이어볼 수 있는 링크를 카카오톡으로 받을 수 있습니다.',
  },
  {
    question: '결과물에는 어떤 내용이 포함되나요?',
    answer:
      '핵심 훅, 영상 흐름, 장면 구성, 대사와 자막 방향, 촬영 가이드 등이 포함됩니다.',
  },
]

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    'Bukae',
    'Bukae(부캐)',
    '부캐',
    'AI 숏폼 기획',
    '숏폼 기획',
    '쇼츠 기획',
    '릴스 기획',
    '레퍼런스 영상 분석',
    'AI 영상 기획',
    '촬영 가이드',
  ],
  alternates: {
    canonical: '/mobile-preview',
  },
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    url: '/mobile-preview',
    siteName: SITE_NAME,
    title,
    description,
    images: [
      {
        url: OG_IMAGE_PATH,
        width: 1200,
        height: 1200,
        alt: 'Bukae(부캐) AI 숏폼 영상 기획 서비스 화면',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [OG_IMAGE_PATH],
  },
}

export default function MobilePreviewPage() {
  const faqStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  }

  const softwareStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Bukae(부캐)',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    url: getAbsoluteUrl('/mobile-preview'),
    description,
    image: getAbsoluteUrl(OG_IMAGE_PATH),
  }

  return (
    <>
      {[softwareStructuredData, faqStructuredData].map((entry) => (
        <script
          key={entry['@type']}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }}
        />
      ))}
      <MobilePreviewLanding faqItems={faqItems} />
    </>
  )
}
