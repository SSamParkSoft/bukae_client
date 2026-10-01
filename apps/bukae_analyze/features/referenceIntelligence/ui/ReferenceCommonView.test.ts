// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import selectedReferencesCompleted from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references.json'
import selectedReferencesWithNullVideoId from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed-selected-references-null-video-id.json'
import { CommonReferenceStatusResponseSchema, CommonSelectedReferenceEmbedSchema } from '@/lib/types/api/referenceIntelligence'
import { ReferenceCommonView } from './ReferenceCommonView'

const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
const completedSelectedReferences = CommonSelectedReferenceEmbedSchema.array().parse(selectedReferencesCompleted.selectedReferences)
const nullVideoIdSelectedReferences = CommonSelectedReferenceEmbedSchema.array().parse(selectedReferencesWithNullVideoId.selectedReferences)
const previewSources = completedSelectedReferences.map((reference) => ({
  sourceId: reference.sourceId,
  platform: reference.platform,
  thumbnailUrl: `https://storage.test/${reference.sourceId}.jpg`,
}))
const sourceIds = completedSelectedReferences.map((reference) => reference.sourceId)
afterEach(cleanup)

describe('ReferenceCommonView', () => {
  it('renders canonical v3 evidence refs and grounded external evidence', () => {
    render(createElement(ReferenceCommonView, { result: response.result!, sourceIds: response.sourceIds }))
    expect(screen.getByText(response.result!.insights[0]!.title)).toBeTruthy()
    expect(screen.getAllByText('도출 근거')).toHaveLength(response.result!.insights.length)
    expect(screen.getByText('근거와 출처')).toBeTruthy()
  })

  it.each([{ previews: previewSources }, { previews: [] }])('keeps platform embeds regardless of thumbnail mosaic metadata', ({ previews }) => {
    const { container } = render(createElement(ReferenceCommonView, {
      result: response.result!, sourceIds, previewSources: previews, selectedReferences: completedSelectedReferences,
    }))
    expect(screen.getAllByTitle('공식 플랫폼 레퍼런스 영상')).toHaveLength(2)
    expect(container.querySelector('img')).toBeNull()
  })

  it('uses existing text placeholders when video metadata is absent or blocked, ignoring old thumbnail URLs', async () => {
    const { container } = render(createElement(ReferenceCommonView, {
      result: response.result!, sourceIds, previewSources, selectedReferences: nullVideoIdSelectedReferences,
    }))
    expect(screen.getByText('Instagram 미리보기 없음')).toBeTruthy()
    fireEvent.error(screen.getByTitle('공식 플랫폼 레퍼런스 영상'))
    await waitFor(() => expect(screen.getByText('TikTok 미리보기 없음')).toBeTruthy())
    expect(container.querySelector('img')).toBeNull()
  })

  it('keeps source placeholders when selected reference metadata is absent', () => {
    const { container } = render(createElement(ReferenceCommonView, { result: response.result!, sourceIds, previewSources }))
    expect(screen.getByText('Instagram 미리보기 없음')).toBeTruthy()
    expect(screen.getByText('TikTok 미리보기 없음')).toBeTruthy()
    expect(container.querySelector('img')).toBeNull()
  })
})
