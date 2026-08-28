// @vitest-environment jsdom

import { createElement } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceIndividualView } from './ReferenceIndividualView'

describe('ReferenceIndividualView', () => {
  it('renders v3 interpretations and mandatory evidence without stale styles or export prompt', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    expect(screen.getByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)).toBeTruthy()
    expect(screen.getByText('영상 근거')).toBeTruthy()
    expect(screen.queryByText('전체 스타일')).toBeNull()
    expect(screen.queryByText(/export prompt/i)).toBeNull()
  })
})
