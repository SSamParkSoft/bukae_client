import { describe, expect, it } from 'vitest'
import { HistoryItemSchema } from '@/lib/types/api/history'
import { mapHistoryPage } from './historyMapper'

const projectId = '11111111-1111-4111-8111-111111111111'
const generationRequestId = '22222222-2222-4222-8222-222222222222'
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
  platformType: 'YOUTUBE' as const,
  generationCompletedAt: '2026-08-01T00:30:00',
  retentionPlan: 'PRO' as const,
  expiresAt: '2026-09-01T00:30:00',
  remainingDays: 31,
  retentionStatus: 'ACTIVE' as const,
}

const statuses = ['QUEUED', 'METADATA_PENDING', 'ANALYZING', 'PERSISTING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const

function referenceItem(status: typeof statuses[number], index: number) {
  const referenceAnalysisId = `33333333-3333-4333-8333-33333333333${index}`
  return {
    itemType: 'REFERENCE' as const,
    itemId: referenceAnalysisId,
    status,
    occurredAt: `2026-08-01T01:0${index}:00`,
    project: null,
    reference: {
      referenceAnalysisId,
      sourceId,
      title: `레퍼런스 ${index}`,
      platform: 'YOUTUBE' as const,
      platformVideoId: `video-${index}`,
      status,
      failure: status === 'FAILED' ? 'ANALYSIS_FAILED' as const : status === 'EXPIRED' ? 'EXPIRED' as const : null,
      createdAt: `2026-08-01T01:0${index}:00`,
      updatedAt: `2026-08-01T01:0${index}:30`,
      categoryIds: [],
    },
  }
}

function commonItem(contractVersion?: 'reference-ideation.v1') {
  return {
    itemType: 'COMMON' as const,
    itemId: commonAnalysisId,
    status: 'COMPLETED' as const,
    occurredAt: '2026-08-01T02:00:00Z',
    project: null,
    reference: null,
    common: {
      commonAnalysisId,
      ...(contractVersion ? { contractVersion } : {}),
      status: 'COMPLETED' as const,
      sourceIds: [sourceId, '66666666-6666-4666-8666-666666666666'],
      referenceAnalysisIds: ['77777777-7777-4777-8777-777777777777', '88888888-8888-4888-8888-888888888888'],
      title: '기획 인사이트',
      categoryIds: [],
      platforms: ['YOUTUBE' as const],
      failure: null,
      createdAt: '2026-08-01T02:00:00Z',
      updatedAt: '2026-08-01T02:00:00Z',
      thumbnailMosaic: [],
    },
  }
}

describe('historyMapper', () => {
  it.each([undefined, null, { viewCount: 9007199254740992 }, { viewCount: JSON.parse('9223372036854775807') as number }, { collectedAt: '2026-10-27T05:30:00Z', viewCount: 0, likeCount: 123, commentCount: null }])('preserves optional collection snapshots through schema and mapper: %j', (sourceMetadata) => {
    const raw = referenceItem('COMPLETED', 0)
    const dto = HistoryItemSchema.parse({ ...raw, reference: { ...raw.reference, sourceMetadata } })
    const mapped = mapHistoryPage({ items: [dto], page: 0, size: 20, hasPrevious: false, hasNext: false }).items[0]
    if (mapped.itemType !== 'REFERENCE') throw new Error('Unexpected item')
    expect(mapped.reference.sourceMetadata).toEqual(sourceMetadata ?? null)
  })

  it('accepts old thumbnail URLs but retains only source slots and embed identities', () => {
    const legacy = commonItem()
    const oldReference = { ...referenceItem('COMPLETED', 0), reference: { ...referenceItem('COMPLETED', 0).reference, thumbnailUrl: 'https://storage.test/old.jpg' } }
    const item = { ...legacy, common: { ...legacy.common, thumbnailMosaic: [{ sourceId, platform: 'YOUTUBE' as const, thumbnailUrl: 'https://storage.test/old.jpg' }] } }
    const mapped = mapHistoryPage({ items: [item, oldReference], page: 0, size: 20, totalElements: 2, totalPages: 1, hasPrevious: false, hasNext: false })
    const [common, reference] = mapped.items
    if (common.itemType !== 'COMMON' || reference.itemType !== 'REFERENCE') throw new Error('Unexpected history item types')
    expect(common.common.thumbnailMosaic).toEqual([{ sourceId, platform: 'YOUTUBE', thumbnailUrl: null }])
    expect(common.common.sourceIds).toEqual(legacy.common.sourceIds)
    expect(reference.reference).toMatchObject({ sourceId, platformVideoId: 'video-0', thumbnailUrl: null })
  })

  it('keeps the legacy Project route and display enrichment', () => {
    const mapped = mapHistoryPage({
      items: [{
        itemType: 'PROJECT',
        itemId: projectId,
        status: 'COMPLETED',
        occurredAt: project.updatedAt,
        project,
        reference: null,
      }],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })

    expect(mapped.items[0]).toMatchObject({
      itemType: 'PROJECT',
      projectId,
      generationRequestId,
      href: `/shooting-guide?projectId=${projectId}&generationRequestId=${generationRequestId}&mode=history`,
      readOnly: true,
    })
  })

  it('maps every Reference status to its existing status/result route', () => {
    const mapped = mapHistoryPage({
      items: statuses.map((status, index) => referenceItem(status, index + 1)),
      page: 0,
      size: 5,
      totalElements: statuses.length,
      totalPages: 2,
      hasPrevious: false,
      hasNext: true,
    })

    expect(mapped.items).toHaveLength(statuses.length)
    statuses.forEach((status, index) => {
      const item = mapped.items[index]
      const id = `33333333-3333-4333-8333-33333333333${index + 1}`
      expect(item).toMatchObject({
        itemType: 'REFERENCE',
        itemId: id,
        status,
        href: `/reference?referenceAnalysisId=${id}`,
      })
    })
  })

  it('routes ideation Common history through the new ideation detail query', () => {
    const dto = HistoryItemSchema.parse(commonItem('reference-ideation.v1'))
    const mapped = mapHistoryPage({
      items: [dto],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })

    expect(mapped.items[0]).toMatchObject({
      itemType: 'COMMON',
      href: `/reference?referenceIdeationId=${commonAnalysisId}`,
    })
  })

  it('keeps legacy Common history on the legacy detail query', () => {
    const dto = HistoryItemSchema.parse(commonItem())
    const mapped = mapHistoryPage({
      items: [dto],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })

    expect(mapped.items[0]).toMatchObject({
      itemType: 'COMMON',
      href: `/reference?commonAnalysisId=${commonAnalysisId}`,
    })
  })

  it('rejects unknown Common contract versions', () => {
    expect(() => HistoryItemSchema.parse({
      ...commonItem(),
      common: { ...commonItem().common, contractVersion: 'reference-ideation.v2' },
    })).toThrow()
  })
})

describe('history page rolling compatibility', () => {
  it('leaves missing totals absent and preserves accurate legacy totals', () => {
    const slice = { items: [], page: 1, size: 20, hasPrevious: true, hasNext: true }
    expect(mapHistoryPage(slice)).toEqual(slice)
    expect(mapHistoryPage(slice)).not.toHaveProperty('totalElements')
    expect(mapHistoryPage(slice)).not.toHaveProperty('totalPages')
    expect(mapHistoryPage({ ...slice, totalElements: 47, totalPages: 3 })).toEqual({ ...slice, totalElements: 47, totalPages: 3 })
  })
})
