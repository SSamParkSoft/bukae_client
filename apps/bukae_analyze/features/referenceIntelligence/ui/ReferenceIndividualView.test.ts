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
  it('renders v3 integrated interpretations in a closed directing-interpretation disclosure without video evidence observations', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    const frameworkContent = screen.getByRole('heading', { name: '도입' }).closest('article')!
    const stageName = screen.getByRole('heading', { name: '도입' })
    const stageHeader = stageName.parentElement!
    const stageRole = analysis.result!.frameworkStages[0]!.role
    const interpretationSummary = screen.getByText('연출 해석')
    const sceneSummary = screen.getByText('사용된 장면 해석')
    const interpretationDetails = interpretationSummary.closest('details')!
    const sceneDetails = sceneSummary.closest('details')!

    expect(interpretationDetails).toBeTruthy()
    expect(stageHeader.children).toHaveLength(2)
    expect(stageHeader.children[1]?.textContent).toBe(stageRole)
    expect(stageHeader.children[1]?.classList.contains('font-14-rg')).toBe(true)
    expect(stageHeader.children[1]?.classList.contains('text-white/55')).toBe(true)
    expect(sceneDetails).toBeTruthy()
    expect(interpretationDetails).not.toBe(sceneDetails)
    expect(interpretationDetails.open).toBe(false)
    expect(sceneDetails.open).toBe(false)
    expect(
      Boolean(interpretationDetails.compareDocumentPosition(sceneDetails) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true)
    expect(interpretationSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
    expect(sceneSummary.closest('summary')?.querySelector('svg')).toBeTruthy()
    expect(frameworkContent.querySelectorAll('details')).toHaveLength(2)
    expect(interpretationDetails.querySelectorAll('.flex.flex-col')).toHaveLength(1)
    expect(interpretationDetails.textContent).toContain('근거 1')
    expect(interpretationDetails.textContent).toContain('[00:00 ~ 00:01]')
    expect(interpretationDetails.textContent).toContain(analysis.result!.frameworkStages[0]!.videoEvidence[0]!.observation)
    expect(screen.queryByText('장면 구성 1개')).toBeNull()
    expect(screen.queryByText(/근거\s+0\d/)).toBeNull()
    const linkedTranscript = analysis.result!.transcriptSegments.find((segment) => analysis.result!.frameworkStages[0]!.transcriptSegmentIds.includes(segment.id))!
    expect(screen.getByText(linkedTranscript.text)).toBeTruthy()

    fireEvent.click(interpretationSummary)
    expect(interpretationDetails.open).toBe(true)
    const integratedInterpretation = screen.getByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)
    expect(integratedInterpretation.classList.contains('max-w-none')).toBe(true)
    expect(integratedInterpretation.classList.contains('max-w-2xl')).toBe(false)
    const evidenceCards = interpretationDetails.querySelectorAll('article')
    expect(evidenceCards).toHaveLength(analysis.result!.frameworkStages[0]!.videoEvidence.length)
    expect(evidenceCards[0]?.textContent).toContain('근거 1')
    expect(evidenceCards[0]?.textContent).toContain('[00:00 ~ 00:01]')
    expect(evidenceCards[0]?.textContent).toContain(analysis.result!.frameworkStages[0]!.videoEvidence[0]!.observation)
    expect(evidenceCards[0]?.classList.contains('border')).toBe(false)
    expect(evidenceCards[0]?.classList.contains('border-white/10')).toBe(false)
    expect(evidenceCards[0]?.classList.contains('bg-white/[0.03]')).toBe(false)
    expect(evidenceCards[0]?.classList.contains('border-highlight/20')).toBe(false)
    expect(evidenceCards[0]?.classList.contains('bg-highlight/[0.07]')).toBe(false)
    expect(evidenceCards[0]?.firstElementChild?.classList.contains('font-12-md')).toBe(true)
    expect(evidenceCards[0]?.firstElementChild?.classList.contains('font-11-md')).toBe(false)
    expect(evidenceCards[0]?.firstElementChild?.classList.contains('font-13-md')).toBe(false)
    expect(evidenceCards[0]?.parentElement?.classList.contains('flex')).toBe(true)
    expect(evidenceCards[0]?.parentElement?.classList.contains('flex-col')).toBe(true)
    expect(screen.queryByText('영상 근거')).toBeNull()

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
