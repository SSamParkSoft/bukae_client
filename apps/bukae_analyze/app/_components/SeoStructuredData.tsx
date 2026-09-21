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
    alternateName: ['Bukae(부캐)', 'Bukae', '부캐', '부캐서비스', '부캐 서비스', 'qnzo'],
    url: SITE_URL,
    logo: getAbsoluteUrl('/logo.svg'),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: ['Bukae(부캐)', 'Bukae', '부캐', '부캐서비스', '부캐 서비스', 'qnzo'],
    url: SITE_URL,
    inLanguage: 'ko-KR',
    description: DEFAULT_DESCRIPTION,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    alternateName: ['Bukae(부캐)', 'Bukae', '부캐', '부캐서비스', '부캐 서비스', 'qnzo'],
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
