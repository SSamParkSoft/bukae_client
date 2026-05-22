import {
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  getAbsoluteUrl,
} from '@/lib/seo'

export const dynamic = 'force-static'

export function GET() {
  const body = `# ${SITE_NAME}

> ${DEFAULT_DESCRIPTION}

${SITE_NAME}, also written as 부캐, is a Korean web app from 콘텐트럭(contentruck) for creators and teams planning short-form videos. It turns a YouTube, Instagram, or TikTok reference video URL into AI-assisted analysis, planning questions, and a shooting guide.

## Primary Pages

- ${SITE_URL}/: Public landing page and reference video URL entry point.
- ${getAbsoluteUrl('/login')}: Account login page. This is not a public content page.

## Core Topics

- AI short-form video planning
- Reference video analysis
- 쇼츠 자동화
- 영상 분석
- 유튜브 분석
- 인스타 분석
- 틱톡 분석
- 부캐
- 부캐 서비스
- 콘텐트럭
- contentruck
- 쌈박한소프트
- Creator workflow support
- Shooting guide generation
- Korean content planning

## Indexing Notes

The canonical public page is ${SITE_URL}/. Authenticated workflow pages are user-specific and should not be treated as public editorial content.
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  })
}
