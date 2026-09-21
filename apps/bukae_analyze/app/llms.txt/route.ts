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

${SITE_NAME}, also written as Bukae(부캐), 부캐, 부캐서비스, 부캐 서비스, or qnzo, is a Korean web app from 콘텐트럭(contentruck) for creators and teams planning short-form videos. It analyzes YouTube, Instagram, and TikTok reference videos with AI and finds new content-planning insights across references.

## Primary Pages

- ${SITE_URL}/: Public landing page and reference video URL entry point.
- ${getAbsoluteUrl('/login')}: Account login page. This is not a public content page.

## Core Topics

- AI short-form video planning
- AI short-form reference analysis
- Reference video analysis
- 레퍼런스 분석 서비스
- 숏폼 레퍼런스 분석
- 쇼츠 레퍼런스 분석
- 기획인사이트
- 콘텐츠 아이디어
- 콘텐츠 기획
- 영상 분석
- 유튜브 분석
- 인스타 분석
- 릴스 분석
- 틱톡 분석
- 부캐
- 부캐서비스
- 부캐 서비스
- qnzo
- 콘텐트럭
- contentruck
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
