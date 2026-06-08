import { describe, expect, it } from 'vitest'
import type { SceneTranscriptItem } from '@/lib/types/domain'
import {
  getSceneScriptSourcePreviewText,
  getScriptSourceChoiceLabel,
} from './scriptSourcePreview'

const scene: SceneTranscriptItem = {
  sceneNumber: 1,
  timeRange: '00:00-00:04',
  displayScript: '화면 자막입니다.',
  spokenTranscript: '말로 읽은 나레이션입니다.',
  displayScriptSource: 'subtitle',
}

describe('scriptSourcePreview', () => {
  it('returns display script for subtitle source', () => {
    expect(getSceneScriptSourcePreviewText(scene, 'subtitle')).toBe('화면 자막입니다.')
  })

  it('returns spoken transcript for narration source', () => {
    expect(getSceneScriptSourcePreviewText(scene, 'narration')).toBe('말로 읽은 나레이션입니다.')
  })

  it('trims empty source text to an empty string', () => {
    expect(getSceneScriptSourcePreviewText({
      ...scene,
      spokenTranscript: '   ',
    }, 'narration')).toBe('')
  })

  it('labels source choices for Korean UI', () => {
    expect(getScriptSourceChoiceLabel('subtitle')).toBe('자막')
    expect(getScriptSourceChoiceLabel('narration')).toBe('나레이션')
  })
})
