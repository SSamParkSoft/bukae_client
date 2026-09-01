import { beforeEach, describe, expect, it, vi } from 'vitest'
import completedHistorySelectedReferences from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references.json'
import completedHistorySelectedReferencesNull from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/history-common-item-completed-selected-references-null.json'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))

vi.mock('./apiClient', () => ({ apiFetch }))

import { createCommonHistory, getHistory, updateHistoryItem, updateHistoryItems } from './history'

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

  it('requests the combined history with the 0-based default page contract', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([]))))

    await expect(getHistory()).resolves.toMatchObject({ page: 0, size: 5 })
    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history?page=0&size=20&sort=NEWEST')
  })

  it('encodes platform, sort, and the server page without a status filter', async () => {
    apiFetch.mockResolvedValue(new Response(JSON.stringify(pageResponse([]))))

    await getHistory({ page: 2, size: 20, platform: 'INSTAGRAM', categoryId: '55555555-5555-4555-8555-555555555555', sort: 'OLDEST' })

    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history?page=2&size=20&platform=INSTAGRAM&categoryId=55555555-5555-4555-8555-555555555555&sort=OLDEST')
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

  it('accepts a Common history item without an unsupported memo field', async () => {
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
      items: [{ itemType: 'COMMON', itemId: commonAnalysisId }],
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

  it('sends Common admission using only selected history identities', async () => {
    const commonId = '55555555-5555-4555-8555-555555555555'
    apiFetch.mockResolvedValue(new Response(JSON.stringify({
      schemaVersion: 'reference-common-response.v3',
      commonAnalysisId: commonId,
      sourceIds: [sourceId, '66666666-6666-4666-8666-666666666666'],
      title: null,
      status: 'QUEUED',
      failure: null,
      createdAt: null,
      updatedAt: null,
      result: null,
      thumbnailMosaic: [],
    })))

    await expect(createCommonHistory({
      items: [
        { itemType: 'REFERENCE', itemId: referenceAnalysisId },
        { itemType: 'REFERENCE', itemId: '66666666-6666-4666-8666-666666666666' },
      ],
      title: null,
    }, 'common-key')).resolves.toMatchObject({ commonAnalysisId: commonId, status: 'QUEUED' })

    expect(apiFetch).toHaveBeenCalledWith('/api/v1/history/common', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'common-key' },
      body: JSON.stringify({
        items: [
          { itemType: 'REFERENCE', itemId: referenceAnalysisId },
          { itemType: 'REFERENCE', itemId: '66666666-6666-4666-8666-666666666666' },
        ],
        title: null,
      }),
    })
  })
})
