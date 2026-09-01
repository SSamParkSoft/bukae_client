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
  it('renders v3 integrated interpretations without video evidence observations', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    const integratedInterpretation = screen.getByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)
    expect(integratedInterpretation.classList.contains('max-w-none')).toBe(true)
    expect(integratedInterpretation.classList.contains('max-w-2xl')).toBe(false)
    const frameworkContent = screen.getByRole('heading', { name: '도입' }).closest('article')!
    const interpretationHeading = screen.getByRole('heading', { name: '연출 해석' })
    const sceneSummary = screen.getByText('사용된 장면 해석')
    const sceneDetails = sceneSummary.closest('details')!

    expect(interpretationHeading.closest('section')?.textContent).toContain(analysis.result!.frameworkStages[0]!.integratedInterpretation)
    expect(sceneDetails).toBeTruthy()
    expect(sceneDetails.open).toBe(false)
    expect(sceneSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
    expect(frameworkContent.querySelectorAll('details')).toHaveLength(1)
    expect(screen.queryByText('장면 구성 1개')).toBeNull()
    expect(screen.queryByText(/근거\s+0\d/)).toBeNull()
    expect(screen.queryByText(analysis.result!.frameworkStages[0]!.videoEvidence[0]!.observation)).toBeNull()
    const linkedTranscript = analysis.result!.transcriptSegments.find((segment) => analysis.result!.frameworkStages[0]!.transcriptSegmentIds.includes(segment.id))!
    expect(screen.getByText(linkedTranscript.text)).toBeTruthy()

    fireEvent.click(sceneSummary)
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
