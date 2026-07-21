import { describe, expect, it } from 'vitest'
import type { ScriptTracks } from '@/lib/types/domain'
import {
  getScriptSourceChoiceLabel,
  getScriptSourcePreview,
} from './scriptSourcePreview'

const scriptTracks: ScriptTracks = {
  version: 'benchmark_script_tracks.v1',
  transcriptMode: 'mixed_narration_subtitle',
  fixedOverlays: [{
    id: 'overlay-1',
    type: 'brand',
    text: '공유 고정자막',
    firstSeenSec: 0,
    appearanceStartSecs: [0],
    sourceUnitIds: ['ocr-1'],
  }],
  narrationSegments: [{
    id: 'narration-1',
    startTimeSec: 4,
    endTimeSec: 6,
    text: '나레이션 고유 내용',
    sourceUnitIds: ['speech-1'],
    confidence: 'high',
  }],
  screenTextEvents: [{
    id: 'screen-1',
    startTimeSec: 1,
    endTimeSec: 3,
    text: '자막 고유 내용',
    sourceUnitIds: ['ocr-2'],
    confidence: 'high',
  }],
}

describe('scriptSourcePreview', () => {
  it('returns only screen text events and shared overlays for subtitle choice', () => {
    const preview = getScriptSourcePreview(scriptTracks, 'subtitle')

    expect(preview.segments.map((segment) => segment.text)).toEqual(['자막 고유 내용'])
    expect(preview.fixedOverlays.map((overlay) => overlay.text)).toEqual(['공유 고정자막'])
  })

  it('returns only narration segments and shared overlays for narration choice', () => {
    const preview = getScriptSourcePreview(scriptTracks, 'narration')

    expect(preview.segments.map((segment) => segment.text)).toEqual(['나레이션 고유 내용'])
    expect(preview.fixedOverlays).toHaveLength(1)
  })

  it('keeps selected segments chronological without synthesizing text', () => {
    const preview = getScriptSourcePreview({
      ...scriptTracks,
      narrationSegments: [
        { ...scriptTracks.narrationSegments[0], startTimeSec: 8 },
        { ...scriptTracks.narrationSegments[0], id: 'narration-0', startTimeSec: 2, text: '먼저 나오는 문장' },
      ],
    }, 'narration')

    expect(preview.segments.map((segment) => segment.text)).toEqual([
      '먼저 나오는 문장',
      '나레이션 고유 내용',
    ])
  })

  it('labels source choices for Korean UI', () => {
    expect(getScriptSourceChoiceLabel('subtitle')).toBe('자막')
    expect(getScriptSourceChoiceLabel('narration')).toBe('나레이션')
  })
})
