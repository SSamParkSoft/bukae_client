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
  it('projects source metadata above the completed core summary', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse({ ...basicResponse, sourceMetadata: { description: '원본 캡션', likeCount: 0 } })
    const analysis = toReferenceAnalysisView(response)
    expect(analysis.sourceMetadata).toEqual(response.sourceMetadata)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    const metadata = screen.getByRole('region', { name: '원본 콘텐츠' })
    expect(metadata.textContent).toContain('원본 캡션')
    expect(metadata.nextElementSibling?.getAttribute('aria-labelledby')).toBe('reference-summary-title')
    expect(screen.getByLabelText('좋아요 0')).toBeTruthy()
    expect(toReferenceAnalysisView(ReferenceAnalysisStatusResponseSchema.parse(basicResponse)).sourceMetadata).toBeUndefined()
    expect(toReferenceAnalysisView(ReferenceAnalysisStatusResponseSchema.parse({ ...basicResponse, sourceMetadata: null })).sourceMetadata).toBeNull()
  })

  it('animates independent directing and scene disclosures while preserving their content', () => {
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    const frameworkButton = screen.getByRole('button', { name: '영상 프레임워크' })
    const transcriptButton = screen.getByRole('button', { name: '전체 스크립트' })

    expect(frameworkButton.getAttribute('aria-expanded')).toBe('false')
    expect(transcriptButton.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById('reference-framework-content')).toBeNull()
    expect(document.getElementById('reference-transcript-content')).toBeNull()

    fireEvent.click(frameworkButton)
    expect(frameworkButton.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById('reference-framework-content')).toBeTruthy()
    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: 'reference-framework-content',
      className: 'space-y-4 overflow-hidden',
      initial: { height: 0, opacity: 0, y: -4 },
      animate: { height: 'auto', opacity: 1, y: 0 },
      exit: { height: 0, opacity: 0, y: -4 },
      transition: { duration: 0.2, ease: 'easeOut' },
    }))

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

    fireEvent.click(transcriptButton)
    expect(transcriptButton.getAttribute('aria-expanded')).toBe('true')
    expect(frameworkButton.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById('reference-transcript-content')).toBeTruthy()
    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: 'reference-transcript-content',
      className: 'space-y-3 overflow-hidden',
      initial: { height: 0, opacity: 0, y: -4 },
      animate: { height: 'auto', opacity: 1, y: 0 },
      exit: { height: 0, opacity: 0, y: -4 },
      transition: { duration: 0.2, ease: 'easeOut' },
    }))
    expect(screen.getAllByLabelText('타임스탬프 0:00–0:01')).toHaveLength(1)

    fireEvent.click(frameworkButton)
    expect(frameworkButton.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById('reference-framework-content')).toBeNull()
    expect(transcriptButton.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById('reference-transcript-content')).toBeTruthy()
  })

  it('uses zero-duration motion when reduced motion is requested', () => {
    mocks.reducedMotion = true
    const response = ReferenceAnalysisStatusResponseSchema.parse(basicResponse)
    const analysis = toReferenceAnalysisView(response)
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    const frameworkButton = screen.getByRole('button', { name: '영상 프레임워크' })
    const transcriptButton = screen.getByRole('button', { name: '전체 스크립트' })
    fireEvent.click(frameworkButton)
    const directingButton = screen.getByRole('button', { name: '연출 해석' })
    const directingId = directingButton.getAttribute('aria-controls')!

    fireEvent.click(directingButton)
    fireEvent.click(transcriptButton)

    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: 'reference-framework-content',
      initial: false,
      exit: undefined,
      transition: { duration: 0, ease: 'easeOut' },
    }))
    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: directingId,
      initial: false,
      exit: undefined,
      transition: { duration: 0, ease: 'easeOut' },
    }))
    expect(mocks.motionProps).toContainEqual(expect.objectContaining({
      id: 'reference-transcript-content',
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
