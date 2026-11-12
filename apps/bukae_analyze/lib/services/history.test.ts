import { beforeEach, describe, expect, it, vi } from 'vitest'
import completedHistorySelectedReferences from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references.json'
import completedHistorySelectedReferencesNull from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references-null.json'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))

import { getHistory, updateHistoryItem, updateHistoryItems } from './history'

const projectId = '11111111-1111-4111-8111-111111111111'
const generationRequestId = '22222222-2222-4222-8222-222222222222'
const referenceAnalysisId = '33333333-3333-4333-8333-333333333333'
const sourceId = '44444444-4444-4444-8444-444444444444'
const commonAnalysisId = '55555555-5555-4555-8555-555555555555'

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

  it('accepts slice responses without totals and preserves legacy totals', async () => {
    const slice = { items: [], page: 1, size: 20, hasPrevious: true, hasNext: true }
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify(slice)))
    const result = await getHistory({ page: 1 })
    expect(result).toEqual(slice)
    expect(result).not.toHaveProperty('totalElements')
    expect(result).not.toHaveProperty('totalPages')
    apiFetch.mockResolvedValueOnce(new Response(JSON.stringify({ ...slice, totalElements: 47, totalPages: 3 })))
    await expect(getHistory({ page: 1 })).resolves.toEqual({ ...slice, totalElements: 47, totalPages: 3 })
  })

  it('rejects slice responses without the authoritative hasNext flag', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify({ items: [], page: 0, size: 20, hasPrevious: false })))
    await expect(getHistory()).rejects.toThrow()
  })

  it('requests the combined history with the 0-based default page contract', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([]))))

    await expect(getHistory()).resolves.toMatchObject({ page: 0, size: 5 })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history?page=0&size=20&includeMetadata=true&errorContract=v2&sort=NEWEST')
  })

  it('encodes platform, sort, and the server page without a status filter', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([]))))

    await getHistory({ page: 2, size: 20, itemType: 'COMMON', platform: 'INSTAGRAM', categoryId: '55555555-5555-4555-8555-555555555555', sort: 'OLDEST' })

    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history?page=2&size=20&includeMetadata=true&errorContract=v2&platform=INSTAGRAM&categoryId=55555555-5555-4555-8555-555555555555&itemType=COMMON&sort=OLDEST')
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

  it('accepts a reference history item without a title', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      itemType: 'REFERENCE',
      itemId: referenceAnalysisId,
      status: reference.status,
      occurredAt: reference.createdAt,
      project: null,
      reference: { ...reference, title: null },
    }]))))

    const result = await getHistory()

    expect(result.items[0]).toMatchObject({
      itemType: 'REFERENCE',
      reference: { title: null },
    })
  })

  it('accepts a Common history item with optional metadata', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      itemType: 'COMMON',
      itemId: commonAnalysisId,
      status: 'QUEUED',
      occurredAt: '2026-08-28T16:22:11',
      project: null,
      reference: null,
      common: {
        commonAnalysisId,
        title: null,
        memo: '기획 메모',
        sourceIds: [sourceId, '66666666-6666-4666-8666-666666666666'],
        referenceAnalysisIds: [referenceAnalysisId, '77777777-7777-4777-8777-777777777777'],
        categoryIds: [],
        platforms: ['YOUTUBE'],
        status: 'QUEUED',
        failure: null,
        createdAt: '2026-08-28T16:22:11',
        updatedAt: '2026-08-28T16:22:11',
        thumbnailMosaic: [],
      },
    }]))))

    await expect(getHistory()).resolves.toMatchObject({
      items: [{ itemType: 'COMMON', itemId: commonAnalysisId, common: { memo: '기획 메모' } }],
    })
  })

  it('accepts legacy omitted/null Common metadata and a valid source-aligned selectedReferences list', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([
      completedHistorySelectedReferences,
      completedHistorySelectedReferencesNull,
    ]))))

    const result = await getHistory()

    const [selectedItem, nullItem] = result.items
    if (selectedItem?.itemType !== 'COMMON' || nullItem?.itemType !== 'COMMON') throw new Error('Expected Common history items')
    expect(selectedItem.common.selectedReferences).toEqual(expect.arrayContaining([expect.objectContaining({ platformVideoId: 'yt-history-1' })]))
    expect(nullItem.common.selectedReferences).toBeNull()
  })

  it('rejects a present Common selectedReferences list with a parent source-order mismatch', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      ...completedHistorySelectedReferences,
      common: {
        ...completedHistorySelectedReferences.common,
        selectedReferences: [...completedHistorySelectedReferences.common.selectedReferences].reverse(),
      },
    }]))))

    await expect(getHistory()).rejects.toThrow()
  })

  it.each(['QUEUED', 'ANALYZING', 'PERSISTING'] as const)('accepts source previews for %s ideation history', async (status) => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      ...completedHistorySelectedReferences,
      status,
      common: { ...completedHistorySelectedReferences.common, status, contractVersion: 'reference-ideation.v1' },
    }]))))

    await expect(getHistory()).resolves.toMatchObject({
      items: [{ status, common: {
        thumbnailMosaic: completedHistorySelectedReferences.common.thumbnailMosaic,
        selectedReferences: completedHistorySelectedReferences.common.selectedReferences,
      } }],
    })
  })

  it.each([
    { status: 'ANALYZING', contractVersion: undefined },
    { status: 'FAILED', contractVersion: 'reference-ideation.v1' },
    { status: 'EXPIRED', contractVersion: 'reference-ideation.v1' },
  ])('rejects source previews outside completed or active ideation history: $status/$contractVersion', async ({ status, contractVersion }) => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      ...completedHistorySelectedReferences,
      status,
      common: { ...completedHistorySelectedReferences.common, status, contractVersion },
    }]))))

    await expect(getHistory()).rejects.toThrow()
  })

  it('still rejects source-order mismatches in active ideation previews', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      ...completedHistorySelectedReferences,
      status: 'ANALYZING',
      common: {
        ...completedHistorySelectedReferences.common,
        status: 'ANALYZING',
        contractVersion: 'reference-ideation.v1',
        selectedReferences: [...completedHistorySelectedReferences.common.selectedReferences].reverse(),
      },
    }]))))

    await expect(getHistory()).rejects.toThrow()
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

  it.each(['DURATION_CONTRACT_INVALID', 'PROVIDER_RATE_LIMITED'] as const)('accepts a failed Reference row with the %s failure code', async (failure) => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([{
      itemType: 'REFERENCE',
      itemId: referenceAnalysisId,
      status: 'FAILED',
      occurredAt: reference.createdAt,
      project: null,
      reference: { ...reference, status: 'FAILED', failure },
    }]))))

    await expect(getHistory()).resolves.toMatchObject({ items: [{ itemType: 'REFERENCE', status: 'FAILED', reference: { failure } }] })
  })

  it('sends single-item rename and visibility mutations with a fresh-key boundary', async () => {
    apiFetch.mockResolvedValue(new Response(null, { status: 204 }))

    await updateHistoryItem('REFERENCE', referenceAnalysisId, { title: '새 제목' }, 'history-key-1')

    expect(apiFetch).toHaveBeenCalledWith(`/api/v1/history/items/REFERENCE/${referenceAnalysisId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'history-key-1' },
      body: JSON.stringify({ title: '새 제목' }),
    })
  })

  it('sends an atomic batch hide request without changing selected item identity', async () => {
    apiFetch.mockResolvedValue(new Response(null, { status: 204 }))

    await updateHistoryItems({
      items: [
        { itemType: 'PROJECT', itemId: projectId },
        { itemType: 'REFERENCE', itemId: referenceAnalysisId },
      ],
      visibility: 'HIDDEN',
    }, 'history-key-2')

    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history/items', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'history-key-2' },
      body: JSON.stringify({
        items: [
          { itemType: 'PROJECT', itemId: projectId },
          { itemType: 'REFERENCE', itemId: referenceAnalysisId },
        ],
        visibility: 'HIDDEN',
      }),
    })
  })

})
