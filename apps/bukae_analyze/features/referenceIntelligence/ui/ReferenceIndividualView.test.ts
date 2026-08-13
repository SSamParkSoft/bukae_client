// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ReferenceAnalysis } from '@/lib/types/domain/referenceIntelligence'
import { ReferenceIndividualView } from './ReferenceIndividualView'

const analysis: ReferenceAnalysis = {
  schemaVersion: 'reference-analysis-response.v1',
  referenceAnalysisId: '00000000-0000-4000-8000-000000000001',
  sourceId: '00000000-0000-4000-8000-000000000002',
  sourceUrl: 'https://www.youtube.com/watch?v=video-1',
  platform: 'YOUTUBE',
  platformVideoId: 'video-1',
  title: '제품 소개',
  memo: null,
  status: 'COMPLETED',
  failure: null,
  createdAt: '2026-08-03T00:00:00.000Z',
  updatedAt: '2026-08-03T00:01:00.000Z',
  result: {
    schemaVersion: 'reference_analysis.v1',
    videoSummary: { content: 'content summary', flow: 'flow summary', threeLineSummary: ['one', 'two', 'three'] },
    transcriptSegments: [{ id: 'segment-1', startSec: 0, endSec: 5, text: 'spoken transcript' }],
    frameworkStages: [{
      id: 'stage-1',
      name: 'Hook',
      startSec: 0,
      endSec: 5,
      role: 'attention',
      contentSummary: 'stage summary',
      transcriptSegmentIds: ['segment-1'],
      style: {
        camera: [{ startSec: 0, endSec: 5, description: 'close-up', role: 'framing', intensity: 'high' }],
        composition: [],
        editing: [],
        caption: [],
        bgm: [],
        soundEffects: [],
        emotion: [],
      },
    }],
    overallStyle: { summary: 'overall', visualTone: 'bright', editingRhythm: 'fast', captionStrategy: 'short', soundStrategy: 'effects', emotionalArc: 'curiosity' },
    exportPrompt: 'export prompt',
  },
}

afterEach(cleanup)

describe('ReferenceIndividualView', () => {
  it('keeps narrative display context while hiding technical fields and export prompt', () => {
    render(createElement(ReferenceIndividualView, { analysis }))

    expect(screen.getByText('content summary')).toBeTruthy()
    expect(screen.getByText('flow summary')).toBeTruthy()
    expect(screen.getByText('spoken transcript')).toBeTruthy()
    expect(screen.getByText('Hook')).toBeTruthy()
    expect(screen.getByText('close-up')).toBeTruthy()
    expect(screen.queryByText('close-up · framing · high')).toBeNull()
    expect(screen.queryByText('attention')).toBeNull()
    expect(screen.queryByText('export prompt')).toBeNull()
    expect(screen.getAllByRole('link', { name: '0:00–0:05' })[0]?.getAttribute('href')).toBe('https://www.youtube.com/embed/video-1?start=0')
  })
})
