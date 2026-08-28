// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceIndividualView } from './ReferenceIndividualView'

afterEach(cleanup)

describe('ReferenceIndividualView', () => {
  it('renders v3 interpretations and evidence without framework-card timecodes', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    const integratedInterpretation = screen.getByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)
    expect(integratedInterpretation.classList.contains('max-w-none')).toBe(true)
    expect(integratedInterpretation.classList.contains('max-w-2xl')).toBe(false)
    const frameworkContent = screen.getByRole('heading', { name: '도입' }).closest('article')!
    const evidenceSummary = screen.getByText('연출 해석')
    const sceneSummary = screen.getByText('사용된 장면 해석')
    const evidenceDetails = evidenceSummary.closest('details')!
    const sceneDetails = sceneSummary.closest('details')!

    expect(evidenceDetails).toBeTruthy()
    expect(sceneDetails).toBeTruthy()
    expect(evidenceDetails).not.toBe(sceneDetails)
    expect(evidenceDetails.open).toBe(false)
    expect(sceneDetails.open).toBe(false)
    expect(
      Boolean(evidenceDetails.compareDocumentPosition(sceneDetails) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)
    expect(evidenceSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
    expect(sceneSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
    expect(frameworkContent.querySelectorAll('details')).toHaveLength(2)
    expect(screen.queryByText('장면 구성 1개')).toBeNull()

    fireEvent.click(evidenceSummary)
    expect(evidenceDetails.open).toBe(true)
    expect(sceneDetails.open).toBe(false)
    expect(screen.queryByText(/근거\s+0\d/)).toBeNull()
    const evidenceObservation = screen.getByText(analysis.result!.frameworkStages[0]!.videoEvidence[0]!.observation)
    const evidenceItem = evidenceObservation.closest('li')!
    expect(evidenceItem.querySelector('.lucide-search-check')).toBeTruthy()
    expect(evidenceItem.querySelector('.lucide-scan-eye')).toBeNull()

    fireEvent.click(sceneSummary)
    expect(evidenceDetails.open).toBe(true)
    expect(sceneDetails.open).toBe(true)
    expect(screen.queryByText(/장면\s+0\d/)).toBeNull()
    expect(screen.getByText('장면 내용')).toBeTruthy()
    const subjectRow = screen.getByText(/인물.*설명.*제품/)
    expect(subjectRow.classList.contains('font-14-rg')).toBe(true)
    expect(screen.getByText('장면 내용').classList.contains('font-14-md')).toBe(true)
    expect(screen.getByText('촬영 방식')).toBeTruthy()
    expect(screen.getByText(/고정.*클로즈업.*중앙/)).toBeTruthy()
    expect(screen.queryByText('자막')).toBeNull()
    expect(screen.queryByText('오디오')).toBeNull()
    expect(screen.getByText('서사 역할')).toBeTruthy()
    expect(screen.getAllByText('도입').length).toBeGreaterThan(0)
    expect(screen.queryByText('영상 근거')).toBeNull()
    expect(screen.queryAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(0)
    expect(screen.queryByText('전체 스타일')).toBeNull()
    expect(screen.queryByText(/export prompt/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '전체 스크립트' }))
    expect(screen.getAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(1)
  })

  it('renders caption and audio scene rows when signals exist', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(structuredClone(basicResponse))
    response.result!.scenes[0]!.captionSignals = ['상단 고정 자막']
    response.result!.scenes[0]!.audioSignals = ['경쾌한 효과음']
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))
    fireEvent.click(screen.getByText('사용된 장면 해석'))

    expect(screen.getByText('자막').classList.contains('font-14-md')).toBe(true)
    expect(screen.getByText('상단 고정 자막')).toBeTruthy()
    expect(screen.getByText('오디오').classList.contains('font-14-md')).toBe(true)
    expect(screen.getByText('경쾌한 효과음')).toBeTruthy()
    expect(screen.queryByText(/장면\s+0\d/)).toBeNull()
  })
})
