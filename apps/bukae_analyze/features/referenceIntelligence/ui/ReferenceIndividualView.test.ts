// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ReferenceAnalysisView } from '../lib/referenceViewTypes'
import { ReferenceIndividualView } from './ReferenceIndividualView'

const analysis: ReferenceAnalysisView = {
  platform: 'YOUTUBE',
  platformVideoId: 'video-1',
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
        camera: [{ startSec: 0, endSec: 5, description: 'close-up' }],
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
