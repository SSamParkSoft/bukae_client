import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getReferencePlanningGuide } from './referencePlanningGuide'

vi.mock('./apiClient', () => ({ apiFetch: vi.fn() }))
import { apiFetch } from './apiClient'

const instructions = '서버 기획 지침\n원문을 보존한다.'
beforeEach(() => vi.clearAllMocks())

describe('reference planning guide', () => {
  it('fetches the owner-authorized guide without recording artifact use', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ version: 'reference-analysis-planning-guide.v1', instructions })))
    expect(await getReferencePlanningGuide('analysis-id')).toEqual({ version: 'reference-analysis-planning-guide.v1', instructions })
    expect(apiFetch).toHaveBeenCalledExactlyOnceWith('/api/v1/reference-analyses/analysis-id/planning-guide', { cache: 'no-store' })
  })

  it.each([
    { version: 'unknown', instructions },
    { version: 'reference-analysis-planning-guide.v1', instructions: '  ' },
    { version: 'reference-analysis-planning-guide.v1' },
  ])('rejects invalid guides instead of falling back locally: %j', async (body) => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify(body)))
    await expect(getReferencePlanningGuide('analysis-id')).rejects.toThrow()
  })

  it('preserves HTTP failure for UI policy/error handling', async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response('{}', { status: 403 }))
    await expect(getReferencePlanningGuide('analysis-id')).rejects.toMatchObject({ status: 403 })
  })
})
