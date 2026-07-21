// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ScriptTracks } from '@/lib/types/domain'
import { ScriptTrackTab } from './ScriptTrackTab'

const mixedTracks: ScriptTracks = {
  version: 'benchmark_script_tracks.v1',
  transcriptMode: 'mixed_narration_subtitle',
  fixedOverlays: [{
    id: 'overlay-1',
    type: 'brand',
    text: '공용 고정자막',
    firstSeenSec: 0,
    appearanceStartSecs: [0],
    sourceUnitIds: ['ocr-1'],
  }],
  narrationSegments: [{
    id: 'speech-1',
    startTimeSec: 17,
    endTimeSec: 20,
    text: '전체 음성 스크립트 내용',
    sourceUnitIds: ['speech-1'],
    confidence: 'high',
  }],
  screenTextEvents: [{
    id: 'screen-1',
    startTimeSec: 2,
    endTimeSec: 4,
    text: '화면 자막 내용',
    sourceUnitIds: ['ocr-2'],
    confidence: 'medium',
  }],
}

afterEach(() => cleanup())

describe('ScriptTrackTab', () => {
  it('defaults to narration, keeps fixed overlays shared, and renders non-interactive timestamps', () => {
    render(createElement(ScriptTrackTab, { data: mixedTracks }))

    expect(screen.getByText('전체 음성 스크립트 내용')).toBeTruthy()
    expect(screen.queryByText('화면 자막 내용')).toBeNull()
    expect(screen.getAllByText('공용 고정자막')).toHaveLength(1)

    const timestamp = screen.getByText('00:17')
    expect(timestamp.tagName).toBe('TIME')
    expect(timestamp.closest('button')).toBeNull()
    expect(timestamp.closest('a')).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: '화면 자막' }))

    expect(screen.getByText('화면 자막 내용')).toBeTruthy()
    expect(screen.queryByText('전체 음성 스크립트 내용')).toBeNull()
    expect(screen.getAllByText('공용 고정자막')).toHaveLength(1)
    expect(screen.getByText('00:02')).toBeTruthy()
  })

  it('defaults to the only available screen-text tab for subtitle-dominant tracks', () => {
    render(createElement(ScriptTrackTab, {
      data: {
        ...mixedTracks,
        transcriptMode: 'subtitle_dominant',
        narrationSegments: [],
      },
    }))

    expect(screen.getByText('화면 자막 내용')).toBeTruthy()
    expect(screen.queryByRole('tab', { name: '전체 음성 스크립트' })).toBeNull()
  })

  it('shows an unavailable state without reconstructing legacy scene text', () => {
    render(createElement(ScriptTrackTab, { data: null }))

    expect(screen.getByText('스크립트 데이터를 사용할 수 없습니다')).toBeTruthy()
    expect(screen.queryByText('legacy text')).toBeNull()
  })
})
