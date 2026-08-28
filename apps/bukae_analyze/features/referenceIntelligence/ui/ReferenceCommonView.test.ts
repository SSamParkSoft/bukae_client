// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-common-public-v3/get-response-completed.json'
import { CommonReferenceStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { ReferenceCommonView } from './ReferenceCommonView'

describe('ReferenceCommonView', () => {
  it('renders canonical v3 evidence refs and grounded external evidence', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    render(createElement(ReferenceCommonView, { result: response.result!, thumbnailMosaic: response.thumbnailMosaic }))
    expect(screen.getByText(response.result!.insights[0]!.title)).toBeTruthy()
    expect(screen.getAllByText('도출 근거')).toHaveLength(response.result!.insights.length)
    expect(screen.getByText('근거와 출처')).toBeTruthy()
  })
})
