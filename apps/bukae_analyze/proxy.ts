import { NextRequest, NextResponse } from 'next/server'
import { isMobileUserAgent } from '@/lib/device/mobileUserAgent'

const MOBILE_PREVIEW_PATH = '/mobile-preview'

function isMobilePreviewPath(pathname: string): boolean {
  return pathname === MOBILE_PREVIEW_PATH || pathname.startsWith(`${MOBILE_PREVIEW_PATH}/`)
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isMobilePreviewPath(pathname)) {
    return NextResponse.next()
  }

  if (!isMobileUserAgent(request.headers.get('user-agent'))) {
    return NextResponse.next()
  }

  const rewriteUrl = request.nextUrl.clone()
  rewriteUrl.pathname = MOBILE_PREVIEW_PATH

  return NextResponse.rewrite(rewriteUrl)
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)',
  ],
}
