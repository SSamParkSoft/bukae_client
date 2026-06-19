import { describe, expect, it } from 'vitest'
import { mapSceneTranscripts } from './sceneTranscriptsMapper'

describe('mapSceneTranscripts', () => {
  it('keeps subtitle display script and spoken transcript as separate scene sources', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      transcriptMode: 'subtitle_dominant',
      scenes: [
        {
          sceneNumber: 17,
          displayScript: '화면에 표시된 자막 문장',
          spokenTranscript: '말로 전달된 나레이션 문장',
          spokenTranscriptInference: true,
          spokenTranscriptInferenceReason: '음성 흐름과 화면 자막 근거를 함께 사용해 나레이션을 추론했어요.',
          spokenTranscriptInaccurate: true,
          spokenTranscriptInaccurateReason: 'AI가 부정확한 답변으로 응답했어요.',
          speechRecognitionTranscript: '음성 인식 확인용 문장',
          onScreenText: ['분리된 화면 텍스트 조각'],
          scriptSource: 'subtitle',
          displayScriptSource: 'mixed',
        },
      ],
    })

    expect(result.scenes[0]).toMatchObject({
      sceneNumber: 17,
      displayScript: '화면에 표시된 자막 문장',
      spokenTranscript: '말로 전달된 나레이션 문장',
      spokenTranscriptInference: true,
      spokenTranscriptInferenceReason: '음성 흐름과 화면 자막 근거를 함께 사용해 나레이션을 추론했어요.',
      spokenTranscriptInaccurate: true,
      spokenTranscriptInaccurateReason: 'AI가 부정확한 답변으로 응답했어요.',
      speechRecognitionTranscript: '음성 인식 확인용 문장',
      onScreenText: ['분리된 화면 텍스트 조각'],
      scriptSource: 'subtitle',
    })
    expect(result.scenes[0]).not.toHaveProperty('displayScriptSource')
    expect(result.transcriptMode).toBe('subtitle_dominant')
  })

  it('does not derive a source priority when only one script source is present', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 1,
          displayScript: '자막만 있는 씬',
        },
        {
          sceneNumber: 2,
          spokenTranscript: '나레이션만 있는 씬',
        },
      ],
    })

    expect(result.scenes[0].displayScript).toBe('자막만 있는 씬')
    expect(result.scenes[0].spokenTranscript).toBeUndefined()
    expect(result.scenes[1].displayScript).toBeUndefined()
    expect(result.scenes[1].spokenTranscript).toBe('나레이션만 있는 씬')
    expect(result.scenes[0]).not.toHaveProperty('displayScriptSource')
    expect(result.scenes[1]).not.toHaveProperty('displayScriptSource')
  })

  it('maps snake case overlay fields from scene transcript responses', () => {
    const result = mapSceneTranscripts({
      sceneCount: 1,
      totalDurationSec: 8,
      scenes: [
        {
          sceneNumber: 1,
          display_script: '고정자막을 제외한 자막',
          overlay_text: ['여자친구 삐졌을 때 대처법'],
          on_screen_text: ['여자친구 삐졌을 때 대처법', '고정자막을 제외한 자막'],
          script_source: 'subtitle',
        },
      ],
    })

    expect(result.scenes[0]).toMatchObject({
      displayScript: '고정자막을 제외한 자막',
      overlayText: ['여자친구 삐졌을 때 대처법'],
      onScreenText: ['여자친구 삐졌을 때 대처법', '고정자막을 제외한 자막'],
      scriptSource: 'subtitle',
    })
  })
})
