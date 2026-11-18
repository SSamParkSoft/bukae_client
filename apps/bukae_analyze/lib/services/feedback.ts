import { apiFetchViaProxy } from './apiFetchCore'
import type { FeedbackPayload } from '@/lib/types/domain/feedback'

const MAX_ATTEMPTS = 5
const RETRY_START_MS = 5_000

type FeedbackAttempt =
  | { kind: 'accepted' }
  | { kind: 'auth' | 'session' | 'invalid' }
  | { kind: 'retry'; retryAfter: number | null }

export function feedbackRetryAfter(header: string | null, now: number): number | null {
  if (!header) return null
  const time = /^\d+$/.test(header) ? now + Number(header) * 1_000 : Date.parse(header)
  return Number.isSafeInteger(time) ? Math.max(time, now) : null
}

export function feedbackRetrySchedule(
  attempt: Exclude<FeedbackAttempt, { kind: 'accepted' }>,
  priorRetryCount: number,
  now: number,
  random: number = Math.random(),
) {
  const retryCount = priorRetryCount + 1
  if (attempt.kind !== 'retry') {
    return { retryCount, blocked: attempt.kind, nextRetryAt: null, retryAfter: null }
  }

  const { retryAfter } = attempt
  const backoff = Math.round(RETRY_START_MS * 2 ** priorRetryCount * (0.8 + random * 0.4))
  const nextRetryAt = retryCount < MAX_ATTEMPTS
    ? Math.max(now + backoff, retryAfter ?? now)
    : null
  return { retryCount, blocked: null, nextRetryAt, retryAfter }
}

export async function submitFeedback(
  payload: FeedbackPayload,
  userId: string,
  requestKey: string,
  signal: AbortSignal,
): Promise<FeedbackAttempt> {
  try {
    // Use the normal cookie proxy. A background 401 leaves session renewal to the
    // app's foreground auth lifecycle, so an old tab never writes shared cookies.
    const response = await apiFetchViaProxy('/api/v1/feedback', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Idempotency-Key': requestKey, 'X-Feedback-Owner-Id': userId },
      body: JSON.stringify(payload),
      signal,
    })
    const { status } = response
    // Only the durable acceptance status allows the caller to remove its copy.
    // A failure reading the response body cannot undo a received ACK.
    void response.body?.cancel().catch(() => undefined)
    if (status === 202) return { kind: 'accepted' }
    if (status === 401) return { kind: 'session' }
    if (status === 403) return { kind: 'auth' }
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) return { kind: 'invalid' }
    return { kind: 'retry', retryAfter: feedbackRetryAfter(response.headers.get('Retry-After'), Date.now()) }
  } catch {
    return { kind: 'retry', retryAfter: null }
  }
}
