// @vitest-environment jsdom

import { createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import commonResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/common-v2-public-completed.json'
import { CommonReferenceStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { ReferenceCommonView } from './ReferenceCommonView'

describe('ReferenceCommonView', () => {
  it('renders canonical v2 insight lineage and omits absent external evidence', () => {
    const response = CommonReferenceStatusResponseSchema.parse(commonResponse)
    render(createElement(ReferenceCommonView, { result: response.result!, thumbnailMosaic: response.thumbnailMosaic }))
    expect(screen.getByText(response.result!.insights[0]!.title)).toBeTruthy()
    expect(screen.getByText('도출 근거')).toBeTruthy()
    expect(screen.queryByText('근거와 출처')).toBeNull()
  })
})
