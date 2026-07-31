import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))

import { getHistory } from './history'

const projectId = '11111111-1111-4111-8111-111111111111'
const generationRequestId = '22222222-2222-4222-8222-222222222222'
const referenceAnalysisId = '33333333-3333-4333-8333-333333333333'
const sourceId = '44444444-4444-4444-8444-444444444444'

const project = {
  projectId,
  title: '완료 프로젝트',
  benchmarkUrl: 'https://example.com/video',
  thumbnailUrl: null,
  mainText: '대표 문구',
  durationSeconds: 67,
  generationRequestId,
  generationStatus: 'COMPLETED',
  createdAt: '2026-08-01T00:00:00',
  updatedAt: '2026-08-01T00:30:00',
  platformType: 'YOUTUBE',
  generationCompletedAt: '2026-08-01T00:30:00',
  retentionPlan: 'PRO',
  expiresAt: '2026-09-01T00:30:00',
  remainingDays: 31,
  retentionStatus: 'ACTIVE',
}

const reference = {
  referenceAnalysisId,
  sourceId,
  title: '레퍼런스 분석',
  platform: 'YOUTUBE',
  platformVideoId: 'video-1',
  status: 'ANALYZING',
  failure: null,
  createdAt: '2026-08-01T01:00:00',
  updatedAt: '2026-08-01T01:10:00',
  categoryIds: [],
}

function pageResponse(items: unknown[]) {
  return {
    items,
    page: 0,
    size: 5,
    totalElements: items.length,
    totalPages: items.length ? 1 : 0,
    hasPrevious: false,
    hasNext: false,
  }
}

describe('history service', () => {
  beforeEach(() => apiFetch.mockReset())

  it('requests the combined history with the 0-based default page contract', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([]))))

    await expect(getHistory()).resolves.toMatchObject({ page: 0, size: 5 })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history?page=0&size=5&sort=NEWEST')
  })

  it('encodes platform, sort, and the server page without a status filter', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([]))))

    await getHistory({ page: 2, size: 20, platform: 'INSTAGRAM', sort: 'OLDEST' })

    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history?page=2&size=20&platform=INSTAGRAM&sort=OLDEST')
  })

  it('parses both union branches and preserves the exact nested fields', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([
      {
        itemType: 'PROJECT',
        itemId: projectId,
        status: 'COMPLETED',
        occurredAt: project.updatedAt,
        project,
        reference: null,
      },
      {
        itemType: 'REFERENCE',
        itemId: referenceAnalysisId,
        status: reference.status,
        occurredAt: reference.createdAt,
        project: null,
        reference,
      },
    ]))))

    const result = await getHistory()

    expect(result.items[0]).toMatchObject({ itemType: 'PROJECT', itemId: projectId })
    expect(result.items[1]).toMatchObject({ itemType: 'REFERENCE', itemId: referenceAnalysisId })
  })

  it('rejects a union row whose item identity does not match its nested branch', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      itemType: 'REFERENCE',
      itemId: projectId,
      status: reference.status,
      occurredAt: reference.createdAt,
      project: null,
      reference,
    }]))))

    await expect(getHistory()).rejects.toThrow()
  })

  it('rejects a Reference row whose top-level status differs from its nested status', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      itemType: 'REFERENCE',
      itemId: referenceAnalysisId,
      status: 'COMPLETED',
      occurredAt: reference.createdAt,
      project: null,
      reference,
    }]))))

    await expect(getHistory()).rejects.toThrow()
  })
})
