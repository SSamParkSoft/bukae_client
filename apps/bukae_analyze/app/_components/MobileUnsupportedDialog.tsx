'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'
import { createOperationalTraceId } from '@/lib/monitoring/operationalError'

const MOBILE_VISITOR_ID_STORAGE_KEY = 'bukae_analyze:mobile-visitor-id'
const MOBILE_VISIT_DATE_STORAGE_KEY = 'bukae_analyze:mobile-visit-date'
const KOREA_TIME_ZONE = 'Asia/Seoul'
const MOBILE_PREVIEW_PATH = '/mobile-preview'

function isMobileBrowser(): boolean {
  const userAgent = navigator.userAgent.toLowerCase()
  const hasMobileUserAgent = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/.test(userAgent)
  const hasSmallTouchViewport = window.matchMedia('(max-width: 767px) and (pointer: coarse)').matches
  const hasTouchOnlyViewport = navigator.maxTouchPoints > 1 && window.innerWidth < 820

  return hasMobileUserAgent || hasSmallTouchViewport || hasTouchOnlyViewport
}

function getKoreanDateLabel(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOREA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function createVisitorId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function getOrCreateMobileVisitorId(): string {
  try {
    const storedVisitorId = window.localStorage.getItem(MOBILE_VISITOR_ID_STORAGE_KEY)
    if (storedVisitorId) return storedVisitorId

    const visitorId = createVisitorId()
    window.localStorage.setItem(MOBILE_VISITOR_ID_STORAGE_KEY, visitorId)
    return visitorId
  } catch {
    return createVisitorId()
  }
}

function shouldTrackDailyMobileVisit(visitDate: string): boolean {
  try {
    if (window.localStorage.getItem(MOBILE_VISIT_DATE_STORAGE_KEY) === visitDate) {
      return false
    }

    window.localStorage.setItem(MOBILE_VISIT_DATE_STORAGE_KEY, visitDate)
    return true
  } catch {
    return true
  }
}

export function MobileUnsupportedDialog() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (pathname === MOBILE_PREVIEW_PATH) return
      if (!isMobileBrowser()) return

      const mobileVisitorId = getOrCreateMobileVisitorId()
      const traceId = createOperationalTraceId('mobile-preview-redirect')
      const mobileVisitDate = getKoreanDateLabel()
      const currentPath = `${window.location.pathname}${window.location.search}`

      if (shouldTrackDailyMobileVisit(mobileVisitDate)) {
        trackVercelEvent('mobile_access_blocked', {
          feature: 'mobile_handoff',
          checkPoint: 'mobile_preview_redirect',
          flow: 'mobile_preview',
          step: 'mobile_preview_redirect',
          traceId,
          page: currentPath,
          deviceCategory: 'mobile',
          opsStatus: 'redirected',
          blockReason: 'pc_only_service',
          mobileVisitorId,
          mobileVisitDate,
        })
      }

      router.replace(MOBILE_PREVIEW_PATH)
    }, 0)

    return () => window.clearTimeout(timer)
  }, [pathname, router])

  return null
}
