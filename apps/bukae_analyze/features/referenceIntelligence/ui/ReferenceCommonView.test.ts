// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CommonReferenceResultDto } from '@/lib/types/api/referenceIntelligence'
import { ReferenceCommonView } from './ReferenceCommonView'

const sourceId = '11111111-1111-4111-8111-111111111111'

const result: CommonReferenceResultDto = {
  schemaVersion: 'reference-common.v1',
  commonAnalysisId: '22222222-2222-4222-8222-222222222222',
  sourceIds: [sourceId],
  patterns: [],
  alternatives: [],
  sourceSummaries: [],
  generatedAt: '2026-08-01T00:00:00Z',
}

describe('ReferenceCommonView', () => {
  it('renders ordered signed thumbnails and platform placeholders from the Common envelope', () => {
    render(createElement(ReferenceCommonView, {
      result,
      thumbnailMosaic: [
        { sourceId, platform: 'YOUTUBE', thumbnailUrl: 'https://cdn.example.com/one.jpg' },
        { sourceId: '33333333-3333-4333-8333-333333333333', platform: 'INSTAGRAM', thumbnailUrl: null },
      ],
    }))

    expect(screen.getByRole('img', { name: 'YouTube Shorts 레퍼런스 썸네일' }).getAttribute('src')).toBe('https://cdn.example.com/one.jpg')
    expect(screen.getByText('Instagram 미리보기 없음')).toBeTruthy()
    expect(screen.getByLabelText('공통 분석 레퍼런스 미리보기')).toBeTruthy()
  })

  it('hides role-like identifiers while preserving common narrative', () => {
    render(createElement(ReferenceCommonView, {
      result: {
        ...result,
        patterns: [{ patternId: 'pattern-1', semanticRole: 'HOOK', sharedMeaning: '첫 장면에서 관심을 끄는 구조', techniqueCombinations: [], sourceIds: [], frequency: 1, effect: '집중 유도', contexts: [] }],
        alternatives: [{ semanticRole: 'PROOF', expression: '제품 사용 장면', difference: '실제 맥락을 보여줌', techniques: [], sourceIds: [] }],
        sourceSummaries: [{ sourceId, summary3Lines: ['첫째', '둘째', '셋째'], frameworkTree: [{ stepId: 'step-1', title: '도입', primaryRole: 'HOOK', secondaryRoles: ['ATTENTION'], importantMoments: [] }] }],
      },
    }))

    expect(screen.getByText('첫 장면에서 관심을 끄는 구조')).toBeTruthy()
    expect(screen.getByText('제품 사용 장면')).toBeTruthy()
    expect(screen.getByText('도입')).toBeTruthy()
    expect(screen.queryByText('HOOK')).toBeNull()
    expect(screen.queryByText('PROOF')).toBeNull()
    expect(screen.queryByText('ATTENTION')).toBeNull()
  })
})
