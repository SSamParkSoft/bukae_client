import { describe, expect, it } from 'vitest'
import { ProjectHistoryItemSchema } from '@/lib/types/api/project'
import { mapCompletedProjectHistoryPage } from './projectHistoryMapper'

describe('projectHistoryMapper', () => {
  it('maps paged project history response and preserves pagination metadata', () => {
    const mapped = mapCompletedProjectHistoryPage({
      items: [
        {
          projectId: '11111111-1111-4111-8111-111111111111',
          title: '완료 프로젝트',
          benchmarkUrl: 'https://example.com/video',
          thumbnailUrl: 'https://storage.test/thumb.jpg',
          mainText: '대표 문구',
          durationSeconds: 67.4,
          generationRequestId: '22222222-2222-4222-8222-222222222222',
          generationStatus: 'COMPLETED',
          platformType: 'YOUTUBE',
          generationCompletedAt: '2026-07-26T12:00:00',
          retentionPlan: 'PRO',
          expiresAt: '2026-09-24T12:00:00',
          remainingDays: 60,
          retentionStatus: 'ACTIVE',
          createdAt: '2026-07-03T00:00:00',
          updatedAt: '2026-07-03T01:00:00',
        },
      ],
      page: 2,
      size: 5,
      totalElements: 17,
      totalPages: 4,
      hasPrevious: true,
      hasNext: true,
    })

    expect(mapped).toMatchObject({
      page: 2,
      size: 5,
      totalElements: 17,
      totalPages: 4,
      hasPrevious: true,
      hasNext: true,
    })
    expect(mapped.items).toHaveLength(1)
    expect(mapped.items[0]).toMatchObject({
      projectId: '11111111-1111-4111-8111-111111111111',
      mainText: '대표 문구',
      thumbnailUrl: 'https://storage.test/thumb.jpg',
      platformType: 'YOUTUBE',
      platformLabel: 'YouTube Shorts',
      generationCompletedAt: '2026-07-26T12:00:00',
      retentionPlan: 'PRO',
      expiresAt: '2026-09-24T12:00:00',
      remainingDays: 60,
      retentionStatus: 'ACTIVE',
      href: '/shooting-guide?projectId=11111111-1111-4111-8111-111111111111&generationRequestId=22222222-2222-4222-8222-222222222222&mode=history',
      readOnly: true,
    })
  })

  it('rejects zero remaining days in the frozen history contract', () => {
    const result = ProjectHistoryItemSchema.safeParse({
      projectId: '11111111-1111-4111-8111-111111111111',
      title: '만료 직전 프로젝트',
      benchmarkUrl: 'https://example.com/video',
      thumbnailUrl: null,
      mainText: '만료 직전 프로젝트',
      durationSeconds: 67,
      generationRequestId: '22222222-2222-4222-8222-222222222222',
      generationStatus: 'COMPLETED',
      platformType: 'YOUTUBE',
      generationCompletedAt: '2026-07-26T12:00:00',
      retentionPlan: 'PRO',
      expiresAt: '2026-07-26T12:00:00',
      remainingDays: 0,
      retentionStatus: 'ACTIVE',
      createdAt: '2026-07-03T00:00:00',
      updatedAt: '2026-07-03T01:00:00',
    })

    expect(result.success).toBe(false)
  })

  it('maps legacy exempt rows with nullable retention fields', () => {
    const mapped = mapCompletedProjectHistoryPage({
      items: [{
        projectId: '11111111-1111-4111-8111-111111111111',
        title: '기존 프로젝트',
        benchmarkUrl: null,
        thumbnailUrl: null,
        mainText: '기존 프로젝트',
        durationSeconds: null,
        generationRequestId: '22222222-2222-4222-8222-222222222222',
        generationStatus: 'COMPLETED',
        platformType: null,
        generationCompletedAt: '2026-06-01T12:00:00',
        retentionPlan: null,
        expiresAt: null,
        remainingDays: null,
        retentionStatus: 'LEGACY_EXEMPT',
        createdAt: '2026-06-01T00:00:00',
        updatedAt: '2026-06-01T01:00:00',
      }],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })

    expect(mapped.items[0]).toMatchObject({
      platformType: null,
      platformLabel: null,
      generationCompletedAt: '2026-06-01T12:00:00',
      retentionPlan: null,
      expiresAt: null,
      remainingDays: null,
      retentionStatus: 'LEGACY_EXEMPT',
    })
  })

  it('preserves a null main text without falling back to the project title', () => {
    const mapped = mapCompletedProjectHistoryPage({
      items: [{
        projectId: '11111111-1111-4111-8111-111111111111',
        title: '새 프로젝트',
        benchmarkUrl: 'https://example.com/video',
        thumbnailUrl: null,
        mainText: null,
        durationSeconds: null,
        generationRequestId: '22222222-2222-4222-8222-222222222222',
        generationStatus: 'COMPLETED',
        platformType: 'YOUTUBE',
        generationCompletedAt: '2026-07-26T12:00:00',
        retentionPlan: 'PRO',
        expiresAt: '2026-09-24T12:00:00',
        remainingDays: 60,
        retentionStatus: 'ACTIVE',
        createdAt: '2026-07-03T00:00:00',
        updatedAt: '2026-07-03T01:00:00',
      }],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      hasPrevious: false,
      hasNext: false,
    })

    expect(mapped.items[0].mainText).toBeNull()
  })
})
