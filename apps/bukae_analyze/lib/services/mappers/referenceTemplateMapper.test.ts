import { describe, expect, it } from 'vitest'
import { mapReferenceTemplatePreparation } from './referenceTemplateMapper'

describe('mapReferenceTemplatePreparation', () => {
  it('keeps both subtitle and spoken transcript placeholders in scene framework body', () => {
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
      body: [
        '자막: [인물/핵심 대상]를 떠난 [팀명/그룹명]',
        '씬/대사: [인물/핵심 대상]와 [팀명/그룹명]의 이야기를 나누는 걸로 알려져 있는데',
      ].join('\n'),
    }])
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
})
