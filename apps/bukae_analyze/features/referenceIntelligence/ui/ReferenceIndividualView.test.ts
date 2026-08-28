// @vitest-environment jsdom

import { createElement } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceIndividualView } from './ReferenceIndividualView'

describe('ReferenceIndividualView', () => {
  it('renders v3 interpretations and evidence without framework-card timecodes', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    const integratedInterpretation = screen.getByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)
    expect(integratedInterpretation.classList.contains('max-w-none')).toBe(true)
    expect(integratedInterpretation.classList.contains('max-w-2xl')).toBe(false)
    expect(screen.getByText('장면 구성 1개')).toBeTruthy()
    expect(screen.getByText('장면 01')).toBeTruthy()
    expect(screen.getByText(/인물.*설명.*제품/)).toBeTruthy()
    expect(screen.getByText(/고정.*클로즈업.*중앙/)).toBeTruthy()
    expect(screen.getByText(/서사 역할.*도입/)).toBeTruthy()
    expect(screen.getByText('연출 해석 근거')).toBeTruthy()
    const evidenceLabel = screen.getByText('근거 01')
    expect(evidenceLabel.closest('li')?.querySelector('svg')).toBeTruthy()
    expect(screen.queryByText('영상 근거')).toBeNull()
    expect(screen.queryAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(0)
    expect(screen.queryByText('전체 스타일')).toBeNull()
    expect(screen.queryByText(/export prompt/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '전체 스크립트' }))
    expect(screen.getAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(1)
  })
})
