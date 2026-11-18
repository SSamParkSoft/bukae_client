import { describe, expect, it, vi } from 'vitest'
import { apiFetchViaProxy } from './apiFetchCore'
import { feedbackRetryAfter, feedbackRetrySchedule, submitFeedback } from './feedback'
import { feedbackMessageLength, feedbackNeedsMessage, feedbackSourcePage } from '@/lib/types/domain/feedback'

vi.mock('./apiFetchCore')
const proxy = vi.mocked(apiFetchViaProxy)
const payload = { category: 'BUG', areas: ['REFERENCE'], message: '의견', sourcePage: 'ANALYSIS' } as const
const signal = new AbortController().signal

describe('feedback submission', () => {
  it('accepts a 202 without reading the response body and forwards both request keys', async () => {
    proxy.mockResolvedValueOnce(new Response('not JSON', { status: 202 }))
    await expect(submitFeedback({ ...payload, areas: ['REFERENCE'] }, 'owner', 'key', signal))
      .resolves.toEqual({ kind: 'accepted' })
    expect(proxy).toHaveBeenLastCalledWith('/api/v1/feedback', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Idempotency-Key': 'key', 'X-Feedback-Owner-Id': 'owner' },
      body: JSON.stringify(payload),
      signal,
    })
  })

  it.each([
    [200, 'retry'], [201, 'retry'], [400, 'invalid'], [401, 'session'],
    [403, 'auth'], [409, 'invalid'], [429, 'retry'], [503, 'retry'],
  ])('classifies HTTP %s as %s', async (status, kind) => {
    proxy.mockResolvedValueOnce(new Response(null, { status }))
    await expect(submitFeedback({ ...payload, areas: ['REFERENCE'] }, 'owner', 'key', signal))
      .resolves.toMatchObject({ kind })
  })

  it('respects Retry-After, interpolates retry jitter and stops after repeated failures', () => {
    const now = Date.UTC(2026, 10, 18)
    const retryAfter = now + 60_000
    expect(feedbackRetryAfter('60', now)).toBe(retryAfter)
    expect(feedbackRetryAfter(new Date(retryAfter).toUTCString(), now)).toBe(retryAfter)
    expect(feedbackRetryAfter('invalid', now)).toBeNull()
    const retry = { kind: 'retry', retryAfter: null } as const
    expect(feedbackRetrySchedule(retry, 0, now, 0).nextRetryAt).toBe(now + 4_000)
    expect(feedbackRetrySchedule(retry, 0, now, 1).nextRetryAt).toBe(now + 6_000)
    expect(feedbackRetrySchedule({ ...retry, retryAfter }, 0, now, 1).nextRetryAt).toBe(retryAfter)
    expect(feedbackRetrySchedule(retry, 4, now, 0).nextRetryAt).toBeNull()
    expect(feedbackRetrySchedule({ kind: 'invalid' }, 0, now, 0).blocked).toBe('invalid')
  })

  it('counts NFC code points and only submits coarse route categories', () => {
    expect(feedbackMessageLength('가🧪 ')).toBe(3)
    expect(feedbackMessageLength('가'.repeat(300))).toBe(300)
    expect(feedbackNeedsMessage('OTHER', ['PROJECTS'])).toBe(true)
    expect(feedbackNeedsMessage('BUG', ['OTHER'])).toBe(true)
    expect(feedbackNeedsMessage('BUG', ['REFERENCE'])).toBe(false)
    expect(feedbackSourcePage('/analysis/123')).toBe('ANALYSIS')
    expect(feedbackSourcePage('/unknown/123')).toBe('OTHER')
  })
})
