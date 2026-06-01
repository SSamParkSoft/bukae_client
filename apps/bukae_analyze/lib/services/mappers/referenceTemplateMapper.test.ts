import { describe, expect, it } from 'vitest'
import { mapReferenceTemplatePreparation } from './referenceTemplateMapper'

describe('mapReferenceTemplatePreparation', () => {
  it('maps scene framework body to a single source script line', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [{
        slotId: 'slot-a',
        label: '팀명/그룹명',
        originalText: '오카시',
      }],
      displayFramework: {
        scenes: [{
          sceneId: 'scene-1',
          role: 'hook',
          subtitle: '[인물/핵심 대상]를 떠난 [팀명/그룹명]',
          spokenTranscript: '[인물/핵심 대상]와 [팀명/그룹명]의 이야기를 나누는 걸로 알려져 있는데',
        }],
      },
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.displayFramework).toEqual([{
      blockId: 'scene-1',
      title: 'hook',
      body: '스크립트: [인물/핵심 대상]와 [팀명/그룹명]의 이야기를 나누는 걸로 알려져 있는데',
    }])
  })

  it('uses subtitle as the single script when spoken transcript is absent', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [],
      displayFramework: {
        scenes: [{
          sceneId: 'scene-1',
          role: 'hook',
          subtitle: '[핵심 상황]만 화면에 보이는 장면',
          spokenTranscript: '',
        }],
      },
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.displayFramework[0]?.body).toBe('스크립트: [핵심 상황]만 화면에 보이는 장면')
  })

  it('uses visual summary for scene context instead of subtitle text', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [],
      displayFramework: {
        scenes: [{
          sceneId: 'scene-1',
          role: 'proof_or_demo',
          scriptSource: 'scene_context',
          subtitle: '[핵심 상황]만 화면에 보이는 장면',
          spokenTranscript: '',
          visualSummary: 'AI 추천 종목 나열 및 인물의 표정 변화',
        }],
      },
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.displayFramework[0]?.body)
      .toBe('화면: AI 추천 종목 나열 및 인물의 표정 변화')
  })

  it('does not use subtitle when narration source has no spoken transcript', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [],
      displayFramework: {
        scenes: [{
          sceneId: 'scene-1',
          role: 'proof_or_demo',
          script_source: 'narration',
          subtitle: '[핵심 상황]만 화면에 보이는 장면',
          spokenTranscript: '',
          visualSummary: '로켓 이미지와 계좌 화면을 보여주는 장면',
        }],
      },
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.displayFramework[0]?.body)
      .toBe('화면: 로켓 이미지와 계좌 화면을 보여주는 장면')
  })

  it('preserves scene transition analysis when provided', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [],
      displayFramework: {
        scenes: [{
          sceneId: 'scene-1',
          role: 'hook',
          subtitle: '자막',
          transition: {
            type: 'slide',
            label: '화면이 오른쪽으로 밀리듯 바뀌는 전환',
            evidence: '다음 화면이 옆에서 들어옵니다.',
            confidence: 0.76,
          },
        }],
      },
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.displayFramework[0]?.transition).toEqual({
      type: 'slide',
      label: '화면이 오른쪽으로 밀리듯 바뀌는 전환',
      evidence: '다음 화면이 옆에서 들어옵니다.',
      confidence: 0.76,
    })
  })

  it('keeps only slots that appear in the display framework when there is a match', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [{
        slotId: 'slot-a',
        label: '[핵심 상황]',
        originalText: '핵심 상황',
      }, {
        slotId: 'slot-b',
        label: '[화면 텍스트]',
        originalText: '화면 텍스트',
      }],
      displayFramework: [{
        blockId: 'block-a',
        title: 'proof_or_demo',
        body: '스크립트: 어제 산 주식이 [핵심 상황]가 터져가지고',
      }],
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.slots).toEqual([{
      slotId: 'slot-a',
      label: '[핵심 상황]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '핵심 상황',
      source: 'ai',
    }])
  })
})
