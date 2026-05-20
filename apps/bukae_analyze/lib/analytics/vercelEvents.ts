'use client'

import { track } from '@vercel/analytics'
import { useAuthStore } from '@/store/useAuthStore'

type VercelEventProperty = string | number | boolean | null | undefined

export type VercelCustomEventName =
  | 'analysis_started'
  | 'analysis_completed'
  | 'analysis_failed'
  | 'analysis_polling_slow'
  | 'planning_completed'
  | 'planning_finalize_polling_slow'
  | 'generation_started'
  | 'generation_completed'
  | 'generation_failed'
  | 'generation_polling_slow'
  | 'ai_planning_page_viewed'
  | 'ai_planning_question_failed'
  | 'ai_planning_answer_submitted'
  | 'ai_planning_answer_succeeded'
  | 'ai_planning_answer_failed'
  | 'ai_planning_completed'
  | 'planning_setup_page_viewed'
  | 'planning_setup_submit_started'
  | 'planning_setup_submit_succeeded'
  | 'planning_setup_submit_failed'
  | 'planning_setup_blocked'
  | 'mobile_access_blocked'
  | 'mobile_access_abandoned'
  | 'mobile_url_share_clicked'
  | 'mobile_url_share_failed'
  | 'auth_finalize_failed'

export function trackVercelEvent(
  name: VercelCustomEventName,
  properties?: Record<string, VercelEventProperty>
) {
  if (typeof window === 'undefined') return

  try {
    track(name, properties)
    emitOpsEvent(name, properties)
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[vercel analytics] custom event failed:', name, error)
    }
  }
}

function emitOpsEvent(
  name: VercelCustomEventName,
  properties?: Record<string, VercelEventProperty>
) {
  const userEmail = useAuthStore.getState().user?.email ?? null
  const page = typeof properties?.page === 'string'
    ? properties.page
    : window.location.pathname
  const errorCategory = typeof properties?.errorCategory === 'string'
    ? properties.errorCategory
    : null
  const explicitOpsStatus = typeof properties?.opsStatus === 'string' &&
    ['viewed', 'started', 'succeeded', 'failed', 'blocked', 'abandoned'].includes(properties.opsStatus)
    ? properties.opsStatus
    : null
  const metadata = {
    ...(properties ?? {}),
    page,
    userEmail,
    ...(errorCategory ? { errorCategories: [errorCategory] } : {}),
  }

  const payload = JSON.stringify({
    eventName: name,
    projectId: typeof properties?.projectId === 'string' ? properties.projectId : null,
    source: typeof properties?.source === 'string' ? properties.source : 'bukae_analyze',
    status: explicitOpsStatus ?? (name.endsWith('_failed')
      ? 'failed'
      : name.endsWith('_blocked')
        ? 'blocked'
      : name.endsWith('_abandoned')
        ? 'abandoned'
      : name.endsWith('_completed') || name.endsWith('_succeeded')
        ? 'succeeded'
        : name.endsWith('_viewed')
          ? 'viewed'
          : 'started'),
    metadata,
  })

  if (navigator.sendBeacon) {
    const blob = new Blob([payload], { type: 'application/json' })
    navigator.sendBeacon('/api/ops/events', blob)
    return
  }

  void fetch('/api/ops/events', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: payload,
    keepalive: true,
  })
}
