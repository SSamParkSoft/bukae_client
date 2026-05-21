'use client'

import { useEffect } from 'react'
import { trackVercelEvent } from '@/lib/analytics/vercelEvents'

const TRACKED_HANDOFF_STORAGE_PREFIX = 'bukae_analyze:tracked-handoff-pc-opened:'
const HANDOFF_SESSION_STORAGE_KEY = 'bukae_analyze:current-handoff-id'
const HANDOFF_MOBILE_VISITOR_SESSION_STORAGE_KEY = 'bukae_analyze:current-handoff-mobile-visitor-id'

function isMobileBrowser(): boolean {
  const userAgent = navigator.userAgent.toLowerCase()
  const hasMobileUserAgent = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/.test(userAgent)
  const hasSmallTouchViewport = window.matchMedia('(max-width: 767px) and (pointer: coarse)').matches
  const hasTouchOnlyViewport = navigator.maxTouchPoints > 1 && window.innerWidth < 820

  return hasMobileUserAgent || hasSmallTouchViewport || hasTouchOnlyViewport
}

function hasTrackedPcOpen(handoffId: string): boolean {
  try {
    const key = `${TRACKED_HANDOFF_STORAGE_PREFIX}${handoffId}`
    if (window.sessionStorage.getItem(key)) return true

    window.sessionStorage.setItem(key, '1')
    return false
  } catch {
    return false
  }
}

function storeCurrentHandoff(handoffId: string, mobileVisitorId: string | null) {
  try {
    window.sessionStorage.setItem(HANDOFF_SESSION_STORAGE_KEY, handoffId)
    if (mobileVisitorId) {
      window.sessionStorage.setItem(HANDOFF_MOBILE_VISITOR_SESSION_STORAGE_KEY, mobileVisitorId)
    }
  } catch {
    return
  }
}

export function MobileHandoffPcTracker() {
  useEffect(() => {
    if (isMobileBrowser()) return

    const params = new URLSearchParams(window.location.search)
    const handoffId = params.get('handoffId')
    if (!handoffId) return

    const mobileVisitorId = params.get('mobileVisitorId')
    storeCurrentHandoff(handoffId, mobileVisitorId)
    if (hasTrackedPcOpen(handoffId)) return

    const projectId = params.get('projectId')

    trackVercelEvent('mobile_handoff_pc_opened', {
      feature: 'mobile_handoff',
      checkPoint: 'mobile_pc_open',
      flow: 'home',
      step: 'mobile_pc_open',
      opsStatus: 'succeeded',
      deviceCategory: 'pc',
      handoffId,
      mobileVisitorId,
      handoffUrl: window.location.href,
      landingPath: window.location.pathname,
      projectId,
    })
  }, [])

  return null
}
