import { describe, expect, it } from 'vitest'
import type { SceneTranscriptsResponseDto } from '@/lib/types/api/sceneTranscripts'
import { mapSceneTranscripts, mapScriptTracks } from './sceneTranscriptsMapper'

const trackFields = {
  scriptTracksVersion: 'benchmark_script_tracks.v1',
  transcriptMode: 'mixed_narration_subtitle' as const,
  fixedOverlays: [{
    id: 'overlay-1',
    type: 'brand',
    text: 'Bukae',
    firstSeenSec: 1.5,
    appearanceStartSecs: [1.5, 8],
    sourceUnitIds: ['ocr-1'],
  }],
  narrationSegments: [{
    id: 'speech-1',
    startTimeSec: 0,
    endTimeSec: 4.2,
    text: '나레이션 트랙',
    sourceUnitIds: ['speech-1'],
    confidence: 'high',
  }],
  screenTextEvents: [{
    id: 'ocr-1',
    startTimeSec: 1,
    endTimeSec: 2.4,
    text: '화면 자막 트랙',
    sourceUnitIds: ['ocr-1'],
    confidence: 'medium',
  }],
}

describe('mapScriptTracks', () => {
  it('maps narration, screen text, and shared overlays without changing source ids', () => {
    const tracks = mapScriptTracks(trackFields)

    expect(tracks).toEqual({
      version: 'benchmark_script_tracks.v1',
      transcriptMode: 'mixed_narration_subtitle',
      fixedOverlays: trackFields.fixedOverlays,
      narrationSegments: trackFields.narrationSegments,
      screenTextEvents: trackFields.screenTextEvents,
    })
  })

  it('treats a missing version as unavailable instead of reconstructing scenes', () => {
    expect(mapScriptTracks({})).toBeUndefined()

    const result = mapSceneTranscripts({
      scenes: [{ sceneNumber: 1, spokenTranscript: 'legacy text' }],
    } as SceneTranscriptsResponseDto)

    expect(result.available).toBe(false)
    expect(result.scriptTracks).toBeUndefined()
  })

  it('keeps versioned empty arrays available', () => {
    const result = mapSceneTranscripts({
      ...trackFields,
      fixedOverlays: [],
      narrationSegments: [],
      screenTextEvents: [],
    } as SceneTranscriptsResponseDto)

    expect(result.available).toBe(true)
    expect(result.scriptTracks?.narrationSegments).toEqual([])
    expect(result.scriptTracks?.screenTextEvents).toEqual([])
  })
})
