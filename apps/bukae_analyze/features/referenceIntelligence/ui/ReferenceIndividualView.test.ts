// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceIndividualView } from './ReferenceIndividualView'

const mocks = vi.hoisted(() => ({
  reducedMotion: false,
  motionProps: [] as Array<Record<string, unknown>>,
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => createElement(Fragment, null, children),
  motion: {
    div: ({ children, initial, animate, exit, transition, ...props }: { children?: ReactNode; [key: string]: unknown }) => {
      mocks.motionProps.push({ initial, animate, exit, transition, ...props })
      return createElement('div', props, children)
    },
  },
  useReducedMotion: () => mocks.reducedMotion,
}))

afterEach(cleanup)
beforeEach(() => {
  mocks.reducedMotion = false
  mocks.motionProps = []
})

describe('ReferenceIndividualView', () => {
  it('animates independent directing and scene disclosures while preserving their content', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    const stageName = screen.getByRole('heading', { name: '도입' })
    const stageHeader = stageName.parentElement!
    const stageRole = analysis.result!.frameworkStages[0]!.role
    const directingButton = screen.getByRole('button', { name: '연출 해석' })
    const sceneButton = screen.getByRole('button', { name: '사용된 장면 해석' })
    const directingId = directingButton.getAttribute('aria-controls')!
    const sceneId = sceneButton.getAttribute('aria-controls')!

    expect(stageHeader.children).toHaveLength(2)
    expect(stageHeader.children[1]?.textContent).toBe(stageRole)
    expect(stageHeader.children[1]?.classList.contains('font-14-rg')).toBe(true)
    expect(stageHeader.children[1]?.classList.contains('text-white/55')).toBe(true)
    expect(directingButton.getAttribute('aria-expanded')).toBe('false')
    expect(sceneButton.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById(directingId)).toBeNull()
    expect(document.getElementById(sceneId)).toBeNull()
    expect(screen.queryByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)).toBeNull()
    expect(screen.queryByText(analysis.result!.frameworkStages[0]!.videoEvidence[0]!.observation)).toBeNull()
    expect(screen.queryByText('장면 내용')).toBeNull()
    expect(screen.queryByText('장면 구성 1개')).toBeNull()
    const linkedTranscript = analysis.result!.transcriptSegments.find((segment) => analysis.result!.frameworkStages[0]!.transcriptSegmentIds.includes(segment.id))!
    expect(screen.getByText(linkedTranscript.text)).toBeTruthy()

    fireEvent.click(directingButton)
    expect(directingButton.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(directingId)).toBeTruthy()
    const integratedInterpretation = screen.getByText(analysis.result!.frameworkStages[0]!.integratedInterpretation)
    expect(integratedInterpretation.classList.contains('max-w-none')).toBe(true)
    expect(integratedInterpretation.classList.contains('max-w-2xl')).toBe(false)
    const evidenceCards = document.getElementById(directingId)!.querySelectorAll('article')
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
    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: directingId,
      className: 'overflow-hidden',
      initial: { height: 0, opacity: 0, y: -4 },
      animate: { height: 'auto', opacity: 1, y: 0 },
      exit: { height: 0, opacity: 0, y: -4 },
      transition: { duration: 0.2, ease: 'easeOut' },
    }))

    fireEvent.click(sceneButton)
    expect(sceneButton.getAttribute('aria-expanded')).toBe('true')
    expect(directingButton.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(sceneId)).toBeTruthy()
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

    fireEvent.click(directingButton)
    expect(directingButton.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById(directingId)).toBeNull()
    expect(sceneButton.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('장면 내용')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '전체 스크립트' }))
    expect(screen.getAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(1)
  })

  it('uses zero-duration motion when reduced motion is requested', () => {
    mocks.reducedMotion = true
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))
    const directingButton = screen.getByRole('button', { name: '연출 해석' })
    const directingId = directingButton.getAttribute('aria-controls')!

    fireEvent.click(directingButton)

    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: directingId,
      initial: false,
      exit: undefined,
      transition: { duration: 0, ease: 'easeOut' },
    }))
  })

  it('renders caption and audio scene rows when signals exist', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(structuredClone(basicResponse))
    response.result!.scenes[0]!.captionSignals = ['상단 고정 자막']
    response.result!.scenes[0]!.audioSignals = ['경쾌한 효과음']
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))
    fireEvent.click(screen.getByRole('button', { name: '사용된 장면 해석' }))

    expect(screen.getByText('자막').classList.contains('font-14-md')).toBe(true)
    expect(screen.getByText('상단 고정 자막')).toBeTruthy()
    expect(screen.getByText('오디오').classList.contains('font-14-md')).toBe(true)
    expect(screen.getByText('경쾌한 효과음')).toBeTruthy()
    expect(screen.queryByText(/장면\s+0\d/)).toBeNull()
  })
})
