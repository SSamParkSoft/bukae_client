// @vitest-environment jsdom

import { createElement } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ScriptTracks } from '@/lib/types/domain'
import { CreationModeSelection } from './CreationModeSelection'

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

function renderSelection() {
  return render(createElement(CreationModeSelection, {
    selectedSourceChoice: null,
    scriptTracks,
    isScriptTracksLoading: false,
    isScriptTracksError: false,
    onRetryScriptTracks: vi.fn(),
    onSelectScriptSource: vi.fn(),
  }))
}

afterEach(() => cleanup())

describe('CreationModeSelection', () => {
  it('previews the selected independent track with shared overlays once', () => {
    renderSelection()

    fireEvent.click(screen.getAllByRole('button', { name: '자세히 보기' })[0])
    expect(screen.getByText('자막 고유 내용')).toBeTruthy()
    expect(screen.queryByText('나레이션 고유 내용')).toBeNull()
    expect(screen.getAllByText('공유 고정자막')).toHaveLength(1)

    fireEvent.click(screen.getByText('나레이션 활용하기').closest('button')!)
    fireEvent.click(screen.getAllByRole('button', { name: '자세히 보기' })[0])
    fireEvent.click(screen.getAllByRole('button', { name: '자세히 보기' })[1])
    expect(screen.getByText('나레이션 고유 내용')).toBeTruthy()
    expect(screen.queryByText('자막 고유 내용')).toBeNull()
    expect(screen.getAllByText('공유 고정자막')).toHaveLength(1)
  })

  it('disables both source choices when independent tracks are unavailable', () => {
    render(createElement(CreationModeSelection, {
      selectedSourceChoice: null,
      scriptTracks: null,
      isScriptTracksLoading: false,
      isScriptTracksError: false,
      onRetryScriptTracks: vi.fn(),
      onSelectScriptSource: vi.fn(),
    }))

    expect(screen.getAllByText('독립 스크립트 데이터를 사용할 수 없어 선택할 수 없습니다.')).toHaveLength(2)
    expect(screen.getByText('자막 활용하기').closest('button')).toHaveProperty('disabled', true)
  })
})
