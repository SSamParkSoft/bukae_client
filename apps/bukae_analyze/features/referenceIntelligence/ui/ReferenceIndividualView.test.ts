// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ReferenceAnalysisStatusResponseSchema } from '@/lib/types/api/referenceIntelligence'
import { mapReferenceAnalysis } from '@/lib/services/mappers/referenceIntelligenceMapper'
import type { ReferenceAnalysisView } from '../lib/referenceViewTypes'
import { toReferenceAnalysisView } from '../lib/referenceViewTypes'
import syntheticPayload from '../fixtures/reference-analysis-response-v2-synthetic.json'
import { ReferenceIndividualView } from './ReferenceIndividualView'

const analysis: ReferenceAnalysisView = {
  platform: 'YOUTUBE',
  platformVideoId: 'video-1',
  durationSec: 5,
  timestampValidationError: null,
  result: {
    videoSummary: { content: 'content summary', flow: 'flow summary', threeLineSummary: ['one', 'two', 'three'] },
    transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 5, text: 'spoken transcript' }],
    frameworkStages: [{
      id: 'stage-1',
      name: 'Hook',
      startSec: 0,
      endSec: 5,
      contentSummary: 'stage summary',
      transcriptSegmentIds: ['segment-1'],
      style: {
        camera: [{ startSec: 0, endSec: 5, role: 'framing', intensity: 'medium', choice: 'close-up', effect: 'focus', pattern: 'single subject', sceneIds: ['scene-1'] }],
        composition: [],
        editing: [],
        caption: [],
        bgm: [],
        soundEffects: [],
        emotion: [],
      },
    }],
    overallStyle: { summary: 'overall', visualTone: 'bright', editingRhythm: 'fast', captionStrategy: 'short', soundStrategy: 'effects', emotionalArc: 'curiosity' },
  },
}

afterEach(cleanup)

describe('ReferenceIndividualView', () => {
  it('renders the parsed synthetic V2 observation fields in the completed detail view', () => {
    const parsed = ReferenceAnalysisStatusResponseSchema.parse(syntheticPayload)
    const mapped = mapReferenceAnalysis(parsed)
    const exactAnalysis = toReferenceAnalysisView(mapped)

    render(createElement(ReferenceIndividualView, { analysis: exactAnalysis }))
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))

    expect(screen.queryByRole('link', { name: '타임스탬프 0:00–0:01' })).toBeNull()
    expect(screen.getAllByRole('link', { name: '타임스탬프 0:00–0:04' })).toHaveLength(2)
    expect(screen.getByText('camera choice')).toBeTruthy()
    const effectLabels = screen.getAllByText('효과', { exact: true })
    const patternLabels = screen.getAllByText('패턴', { exact: true })
    expect(effectLabels).toHaveLength(7)
    expect(patternLabels).toHaveLength(7)
    for (const label of [...effectLabels, ...patternLabels]) {
      const outer = label.parentElement
      expect(outer?.className).toContain('inline-flex')
      expect(outer?.className).toContain('items-center')
      expect(outer?.className).toContain('gap-1.5')
      expect(outer?.className).not.toContain('rounded-md')
      expect(outer?.className).not.toContain('border')
      expect(outer?.className).not.toContain('bg-white')
      expect(outer?.className).not.toContain('px-2')
      expect(outer?.className).not.toContain('py-0.5')
      expect(label.className).toContain('rounded-sm')
      expect(label.className).toContain('font-12-md')
      expect(label.className).toContain('bg-white/10')
      expect(label.className).not.toContain('highlight')
    }
    for (const value of [screen.getByText('camera effect', { exact: true }), screen.getByText('camera pattern', { exact: true })]) {
      expect(value.className).toContain('font-12-rg')
      expect(value.className).toContain('text-white/70')
      expect(value.className).not.toContain('highlight')
    }
    expect(screen.queryByText(/선택:/)).toBeNull()
    expect(screen.queryByText(/장면 ID/)).toBeNull()
  })

  it('keeps narrative display context while hiding technical fields and export prompt', () => {
    render(createElement(ReferenceIndividualView, { analysis }))

    expect(screen.getByText('content summary')).toBeTruthy()
    expect(screen.getByText('flow summary')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '영상 프레임워크' }))
    fireEvent.click(screen.getByRole('button', { name: '전체 스크립트' }))
    expect(screen.getAllByText('spoken transcript')).toHaveLength(2)
    expect(screen.getByText('Hook')).toBeTruthy()
    expect(screen.getByText('close-up')).toBeTruthy()
    expect(screen.getByText('효과', { exact: true })).toBeTruthy()
    expect(screen.getByText('focus', { exact: true })).toBeTruthy()
    expect(screen.getByText('패턴', { exact: true })).toBeTruthy()
    expect(screen.getByText('single subject', { exact: true })).toBeTruthy()
    expect(screen.queryByText('attention')).toBeNull()
    expect(screen.queryByText('export prompt')).toBeNull()
    expect(screen.getAllByRole('link', { name: '타임스탬프 0:00–0:05' })[0]?.getAttribute('href')).toBe('https://www.youtube.com/embed/video-1?start=0')
    expect(screen.getByText('사용된 스크립트')).toBeTruthy()
  })

  it('can render analysis details without a duplicate video embed in a split layout', () => {
    render(createElement(ReferenceIndividualView, { analysis, showEmbed: false }))

    expect(screen.queryByTitle('공식 플랫폼 레퍼런스 영상')).toBeNull()
    expect(screen.getByText('content summary')).toBeTruthy()
  })

  it('fails closed before displaying or seeking invalid timestamp data', () => {
    render(createElement(ReferenceIndividualView, {
      analysis: { ...analysis, timestampValidationError: 'invalid timestamp' },
    }))

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.queryByText('content summary')).toBeNull()
    expect(screen.queryByTitle('공식 플랫폼 레퍼런스 영상')).toBeNull()
  })
})
