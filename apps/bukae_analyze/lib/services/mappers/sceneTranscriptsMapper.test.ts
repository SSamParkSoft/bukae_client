import { describe, expect, it } from 'vitest'
import { mapSceneTranscripts } from './sceneTranscriptsMapper'

describe('mapSceneTranscripts', () => {
  it('propagates explicit displayScriptSource without using scriptSource for the display badge contract', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '자막으로 표시할 문장',
          spokenTranscript: '내레이션 문장',
          onScreenText: ['자막으로 표시할 문장'],
          scriptSource: 'subtitle',
          displayScriptSource: 'narration',
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('narration')
  })

  it('propagates explicit mixed displayScriptSource', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '내레이션 문장 화면 자막',
          spokenTranscript: '내레이션 문장',
          onScreenText: ['화면 자막'],
          displayScriptSource: 'mixed',
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('mixed')
  })

  it('derives subtitle displayScriptSource when displayScript matches screen text', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '화면 자막',
          onScreenText: ['화면 자막'],
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('subtitle')
  })

  it('derives narration when spoken transcript exists even if displayScript matches screen text', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '화면 자막',
          spokenTranscript: '내레이션',
          onScreenText: ['화면 자막'],
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('narration')
  })

  it('derives narration when displayScript matches spokenTranscript even if onScreenText exists', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '내레이션',
          spokenTranscript: '내레이션',
          onScreenText: ['내레이션'],
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('narration')
  })

  it('does not derive mixed only because speech and screen text both exist', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '내레이션 화면 자막',
          spokenTranscript: '내레이션',
          onScreenText: ['화면 자막'],
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('narration')
  })

  it('falls back safely when displayScriptSource is not a known contract value', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '내레이션',
          spokenTranscript: '내레이션',
          displayScriptSource: 'scene_context',
        },
      ],
    })

    expect(result.scenes[0].displayScriptSource).toBe('narration')
  })
})
