import {
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  getAbsoluteUrl,
} from '@/lib/seo'

const structuredData = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    alternateName: ['부캐', '부캐 서비스', 'Bukae', '콘텐트럭', 'contentruck', '쌈박한소프트'],
    url: SITE_URL,
    logo: getAbsoluteUrl('/logo.svg'),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: ['부캐', '부캐 서비스', 'Bukae'],
    url: SITE_URL,
    inLanguage: 'ko-KR',
    description: DEFAULT_DESCRIPTION,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    alternateName: ['부캐', '부캐 서비스', '쇼츠 자동화', '영상 분석'],
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: SITE_URL,
    inLanguage: 'ko-KR',
    description: DEFAULT_DESCRIPTION,
    creator: {
      '@type': 'Organization',
      name: 'contentruck',
    },
  },
]

export function SeoStructuredData() {
  return (
    <>
      {structuredData.map((entry) => (
        <script
          key={entry['@type']}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }}
        />
      ))}
    </>
  )
}
