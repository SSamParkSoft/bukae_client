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

  it('derives subtitle displayScriptSource only when displayScript matches screen text and narration is absent', () => {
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

  it('derives narration when spokenTranscript exists even if onScreenText exists', () => {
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
})
