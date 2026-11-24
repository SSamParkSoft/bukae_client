// @vitest-environment jsdom

import { createElement, Fragment, type ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import basicResponse from '@/e2e/mock-api/src/fixtures/reference-analysis-common-insights-20260827/basic-v3-public-completed.json'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceIndividualView } from './ReferenceIndividualView'

const mocks = vi.hoisted(() => ({ reducedMotion: false, motionProps: [] as Array<Record<string, unknown>> }))
vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children?: ReactNode }) => createElement(Fragment, null, children),
  motion: { div: ({ children, initial, animate, exit, transition, ...props }: { children?: ReactNode; [key: string]: unknown }) => {
    mocks.motionProps.push({ initial, animate, exit, transition, ...props })
    return createElement('div', props, children)
  } },
  useReducedMotion: () => mocks.reducedMotion,
}))

afterEach(cleanup)
beforeEach(() => { mocks.reducedMotion = false; mocks.motionProps = [] })
const makeAnalysis = () => toReferenceAnalysisView(ReferenceAnalysisStatusResponseSchema.parse(structuredClone(basicResponse)))
const controlledContent = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-controls')!)

describe('ReferenceIndividualView', () => {
  it('starts each sentence on a new line in the summary and interpretation', () => {
    const analysis = makeAnalysis()
    const { videoSummary, frameworkStages } = analysis.result!
    const source = '먼저 들어보세요. 차이가 느껴지나요?\n\n10.5초부터 시작해요!\u2029\u2029끝.'
    const lines = '먼저 들어보세요.\n차이가 느껴지나요?\n\n10.5초부터 시작해요!\u2029\u2029끝.'
    videoSummary.content = videoSummary.flow = videoSummary.threeLineSummary[0] = source
    frameworkStages[0]!.integratedInterpretation = source
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    expect(screen.getAllByText(lines, { normalizer: (text) => text })).toHaveLength(4)
  })

  it('keeps an inline quoted question attached to the Korean that follows it', () => {
    const analysis = makeAnalysis()
    analysis.result!.frameworkStages[0]!.integratedInterpretation = "시청자에게 '왜 자연스러워졌지?'라는 의문을 유발합니다. 반전을 강조합니다."
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    expect(screen.getByText("시청자에게 '왜 자연스러워졌지?'라는 의문을 유발합니다.\n반전을 강조합니다.", { normalizer: (text) => text })).toBeTruthy()
  })

  it('retains source metadata and every summary field', () => {
    const analysis = makeAnalysis()
    analysis.sourceMetadata = { description: '원본 캡션', likeCount: 0 }
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    expect(screen.getByRole('region', { name: '원본 콘텐츠' }).textContent).toContain('원본 캡션')
    expect(screen.getByLabelText('좋아요 0')).toBeTruthy()
    for (const text of [analysis.result!.videoSummary.content, analysis.result!.videoSummary.flow, ...analysis.result!.videoSummary.threeLineSummary]) expect(screen.getByText(text)).toBeTruthy()
  })

  it('opens first stage with interpretation and evidence before collapsed transcript and scenes', () => {
    const analysis = makeAnalysis()
    const stage = analysis.result!.frameworkStages[0]!
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    const button = screen.getByRole('button', { name: new RegExp(stage.name) })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.textContent).toContain('01')
    expect(button.textContent).toContain(stage.role)
    const body = controlledContent(button)!
    expect(within(body).getByText(stage.contentSummary)).toBeTruthy()
    expect(within(body).getByText(stage.integratedInterpretation)).toBeTruthy()
    expect(within(body).getByText(stage.videoEvidence[0]!.observation)).toBeTruthy()
    const script = within(body).getByRole('button', { name: /사용된 스크립트/ })
    const scenes = within(body).getByRole('button', { name: /장면 세부정보/ })
    expect(script.textContent).toContain(`${stage.transcriptSegmentIds.length}개 대사`)
    expect(script.getAttribute('aria-expanded')).toBe('false')
    expect(scenes.getAttribute('aria-expanded')).toBe('false')
    expect(controlledContent(script)).toBeNull()
    expect(controlledContent(scenes)).toBeNull()
    fireEvent.click(script)
    const segment = analysis.result!.transcriptSegments[0]!
    expect(within(controlledContent(script)!).getByText(segment.text)).toBeTruthy()
    expect(within(controlledContent(script)!).getByLabelText('타임스탬프 0:00–0:01')).toBeTruthy()
    fireEvent.click(scenes)
    expect(within(controlledContent(scenes)!).getByText('촬영 방식')).toBeTruthy()
    fireEvent.click(button)
    expect(controlledContent(button)).toBeNull()
  })

  it('toggles each stage and all stages without opening nested transcripts', () => {
    const analysis = makeAnalysis()
    const first = analysis.result!.frameworkStages[0]!
    analysis.result!.frameworkStages.push({ ...first, id: 'second', name: '두 번째 구간' })
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    const second = screen.getByRole('button', { name: /두 번째 구간/ })
    expect(second.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '모두 펼치기' }))
    expect(second.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('button', { name: /사용된 스크립트/ }).every((button) => button.getAttribute('aria-expanded') === 'false')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '모두 접기' }))
    expect(second.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(second)
    expect(second.getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps a long single-stage transcript collapsed and seeks from linked timecodes', () => {
    const analysis = makeAnalysis()
    const segment = analysis.result!.transcriptSegments[0]!
    analysis.result!.transcriptSegments = Array.from({ length: 20 }, (_, index) => ({ ...segment, id: `segment-${index}`, text: `대사 ${index}`, startSec: index, endSec: index + 1 }))
    analysis.result!.frameworkStages[0]!.transcriptSegmentIds = analysis.result!.transcriptSegments.map((item) => item.id)
    analysis.platform = 'YOUTUBE'
    const onSeek = vi.fn()
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false, onSeek }))
    const analysisPanel = screen.getByRole('tabpanel')
    expect(within(analysisPanel).queryByText('대사 19')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /사용된 스크립트.*20개 대사/ }))
    expect(within(analysisPanel).getByText('대사 19')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '타임스탬프 0:19–0:20로 이동' }))
    expect(onSeek).toHaveBeenCalledWith(19)
    fireEvent.click(screen.getByRole('tab', { name: '전체 스크립트' }))
    expect(within(screen.getByRole('tabpanel')).getByText('대사 19')).toBeTruthy()
  })

  it('preserves scene, camera, caption, audio, and narrative fields', () => {
    const analysis = makeAnalysis()
    const scene = analysis.result!.scenes[0]!
    scene.captionSignals = ['상단 고정 자막']
    scene.audioSignals = ['경쾌한 효과음']
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: /장면 세부정보/ }))
    expect(screen.getByText(`${scene.subject} · ${scene.action} · ${scene.visibleContent}`)).toBeTruthy()
    expect(screen.getByText(`${scene.camera} · ${scene.framing} · ${scene.composition}`)).toBeTruthy()
    expect(screen.getByText('상단 고정 자막')).toBeTruthy()
    expect(screen.getByText('경쾌한 효과음')).toBeTruthy()
    expect(screen.getAllByText(scene.narrativeFunction).length).toBeGreaterThan(0)
  })

  it('keeps unique tab and panel IDs across instances', () => {
    const analysis = makeAnalysis()
    const { container } = render(createElement(Fragment, null, createElement(ReferenceIndividualView, { analysis, showEmbed: false }), createElement(ReferenceIndividualView, { analysis, showEmbed: false })))
    const ids = [...container.querySelectorAll('[id]')].map((element) => element.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const tab of screen.getAllByRole('tab')) expect(controlledContent(tab)).toBeTruthy()
  })

  it('preserves disclosures, scroll positions and the mounted embed across tab switches', () => {
    render(createElement(ReferenceIndividualView, { analysis: makeAnalysis() }))
    const embed = screen.getByTitle('공식 플랫폼 레퍼런스 영상')
    const analysisTab = screen.getByRole('tab', { name: '분석' })
    const transcriptTab = screen.getByRole('tab', { name: '전체 스크립트' })
    const analysisPanel = controlledContent(analysisTab)!
    const transcriptPanel = controlledContent(transcriptTab)!
    fireEvent.click(screen.getByRole('button', { name: /사용된 스크립트/ }))
    fireEvent.click(screen.getByRole('button', { name: /장면 세부정보/ }))
    analysisPanel.scrollTop = 320
    fireEvent.scroll(analysisPanel)
    fireEvent.click(transcriptTab)
    expect(transcriptTab.getAttribute('aria-selected')).toBe('true')
    expect(analysisPanel.hidden).toBe(true)
    expect(screen.getByRole('tabpanel')).toBe(transcriptPanel)
    transcriptPanel.scrollTop = 170
    fireEvent.scroll(transcriptPanel)
    // Simulate browsers resetting the offset while a panel is display:none.
    analysisPanel.scrollTop = 0
    fireEvent.click(analysisTab)
    expect(analysisPanel.scrollTop).toBe(320)
    expect(screen.getByRole('button', { name: /사용된 스크립트/ }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: /장면 세부정보/ }).getAttribute('aria-expanded')).toBe('true')
    transcriptPanel.scrollTop = 0
    fireEvent.click(transcriptTab)
    expect(transcriptPanel.scrollTop).toBe(170)
    expect(screen.getByTitle('공식 플랫폼 레퍼런스 영상')).toBe(embed)
  })

  it('supports arrow, Home and End tab navigation without moving focus into the panel', () => {
    render(createElement(ReferenceIndividualView, { analysis: makeAnalysis(), showEmbed: false }))
    const analysisTab = screen.getByRole('tab', { name: '분석' })
    const transcriptTab = screen.getByRole('tab', { name: '전체 스크립트' })
    analysisTab.focus()
    fireEvent.keyDown(analysisTab, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(transcriptTab)
    expect(transcriptTab.getAttribute('aria-selected')).toBe('true')
    expect(analysisTab.tabIndex).toBe(-1)
    fireEvent.keyDown(transcriptTab, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(analysisTab)
    fireEvent.keyDown(analysisTab, { key: 'End' })
    expect(document.activeElement).toBe(transcriptTab)
    fireEvent.keyDown(transcriptTab, { key: 'Home' })
    expect(document.activeElement).toBe(analysisTab)
    fireEvent.keyDown(analysisTab, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(transcriptTab)
  })

  it('shows an explicit empty transcript state', () => {
    const analysis = makeAnalysis()
    analysis.result!.transcriptSegments = []
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))
    fireEvent.click(screen.getByRole('tab', { name: '전체 스크립트' }))
    expect(screen.getByRole('tabpanel').textContent).toContain('스크립트가 없습니다.')
  })

  it('respects reduced motion for every expanded panel', () => {
    mocks.reducedMotion = true
    render(createElement(ReferenceIndividualView, { analysis: makeAnalysis(), showEmbed: false }))
    fireEvent.click(screen.getByRole('button', { name: /사용된 스크립트/ }))
    expect(mocks.motionProps.length).toBeGreaterThan(0)
    for (const props of mocks.motionProps) {
      expect(props.initial).toBe(false)
      expect(props.exit).toBeUndefined()
      expect(props.transition).toEqual({ duration: 0, ease: 'easeOut' })
    }
  })
})
