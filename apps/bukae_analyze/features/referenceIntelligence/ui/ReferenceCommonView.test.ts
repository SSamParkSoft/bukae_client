// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import selectedReferencesCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import selectedReferencesWithNullVideoId from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references-null-video-id.json'
import { CommonReferenceStatusResponseSchema, CommonSelectedReferenceEmbedSchema } from '@/lib/types/api/referenceIntelligence'
import { ReferenceCommonView } from './ReferenceCommonView'

const completedSelectedReferences = CommonSelectedReferenceEmbedSchema.array().parse(selectedReferencesCompleted.selectedReferences)
const nullVideoIdSelectedReferences = CommonSelectedReferenceEmbedSchema.array().parse(selectedReferencesWithNullVideoId.selectedReferences)

describe('ReferenceCommonView', () => {
  it('renders canonical v3 evidence refs and grounded external evidence', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    render(createElement(ReferenceCommonView, { result: response.result!, thumbnailMosaic: response.thumbnailMosaic }))
    expect(screen.getByText(response.result!.insights[0]!.title)).toBeTruthy()
    expect(screen.getAllByText('도출 근거')).toHaveLength(response.result!.insights.length)
    expect(screen.getByText('근거와 출처')).toBeTruthy()
  })

  it('renders opted-in platform embeds and retains legacy mosaic cards when the key is absent', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    const thumbnailMosaic = completedSelectedReferences.map((reference) => ({
      sourceId: reference.sourceId,
      platform: reference.platform,
      thumbnailUrl: `https://example.com/${reference.sourceId}.jpg`,
    }))
    const { rerender } = render(createElement(ReferenceCommonView, {
      result: response.result!,
      thumbnailMosaic,
      selectedReferences: completedSelectedReferences,
    }))
    expect(screen.getByLabelText('기획 인사이트 레퍼런스 미리보기')).toBeTruthy()
    expect(screen.queryByText('분석한 레퍼런스')).toBeNull()
    expect(screen.getAllByTitle('공식 플랫폼 레퍼런스 영상')).toHaveLength(2)

    rerender(createElement(ReferenceCommonView, { result: response.result!, thumbnailMosaic }))
    expect(screen.getByAltText('Instagram 레퍼런스 썸네일')).toBeTruthy()
    expect(screen.getByAltText('TikTok 레퍼런스 썸네일')).toBeTruthy()
  })

  it('uses the same-source mosaic fallback when opted-in video metadata is null', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    const thumbnailMosaic = nullVideoIdSelectedReferences.map((reference) => ({
      sourceId: reference.sourceId,
      platform: reference.platform,
      thumbnailUrl: `https://example.com/${reference.sourceId}.jpg`,
    }))
    const { container } = render(createElement(ReferenceCommonView, {
      result: response.result!,
      thumbnailMosaic,
      selectedReferences: nullVideoIdSelectedReferences,
    }))
    expect(within(container).getByAltText('Instagram 레퍼런스 썸네일')).toBeTruthy()
    expect(within(container).getAllByTitle('공식 플랫폼 레퍼런스 영상')).toHaveLength(1)
  })
})
