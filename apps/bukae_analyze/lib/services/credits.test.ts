import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))
vi.mock('./apiError', () => ({
  throwServiceResponseError: vi.fn(),
}))

import { getCreditQuote } from './credits'

describe('getCreditQuote', () => {
  beforeEach(() => {
    apiFetch.mockReset()
  })

  it('requests the exact quote contract and maps the response', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      operation: 'ANALYSIS',
      durationSec: 61,
      tier: 'TWO_MINUTE',
      requiredCredits: 350,
    })))

    await expect(getCreditQuote({ operation: 'ANALYSIS', durationSec: 61 })).resolves.toEqual({
      operation: 'ANALYSIS',
      durationSec: 61,
      tier: 'TWO_MINUTE',
      requiredCredits: 350,
    })
    expect(apiFetch).toHaveBeenCalledWith(
      '/api/v1/user/credit/quote?operation=ANALYSIS&durationSec=61'
    )
  })

  it('omits duration for the conservative analysis quote', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      operation: 'ANALYSIS',
      durationSec: null,
      tier: 'THREE_MINUTE',
      requiredCredits: 400,
    })))

    await expect(getCreditQuote({ operation: 'ANALYSIS' })).resolves.toMatchObject({
      durationSec: null,
      tier: 'THREE_MINUTE',
      requiredCredits: 400,
    })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/user/credit/quote?operation=ANALYSIS')
  })

  it.each([0, -1, 180.1, Number.NaN])('rejects an invalid duration before fetching: %s', async (durationSec) => {
    await expect(getCreditQuote({ operation: 'ANALYSIS', durationSec })).rejects.toThrow(
      '영상 길이는 0초보다 크고 180초 이하여야 합니다.'
    )
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('requires a duration for generation quotes', async () => {
    await expect(getCreditQuote({ operation: 'GENERATION' })).rejects.toThrow(
      '촬영가이드 생성 견적에는 영상 길이가 필요합니다.'
    )
    expect(apiFetch).not.toHaveBeenCalled()
  })
})
