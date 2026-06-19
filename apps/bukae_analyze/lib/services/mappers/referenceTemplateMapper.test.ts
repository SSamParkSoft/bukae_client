import { describe, expect, it } from 'vitest'
import { mapReferenceTemplatePreparation } from './referenceTemplateMapper'

describe('mapReferenceTemplatePreparation', () => {
  it('maps scene adaptation drafts from preparation response', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-scene',
      status: 'COMPLETED',
      slots: [],
      displayFramework: { scenes: [] },
      sourceMappings: [],
      generationContext: null,
      fixedOverlayNote: {
        cardRole: '고정자막 카드 역할',
        editingGuidance: '전체 제목형 문구로 바꿔주세요.',
        sourceSpecificElements: ['여자친구 삐졌을 때 대처법'],
      },
      sceneAdaptationDrafts: [{
        sceneNumber: 1,
        role: 'hook',
        timeRange: '00:00 - 00:05',
        sceneCore: '갈등 시작',
        referenceScript: '5만 2천원 나오셨습니다.',
        editableScript: '5만 2천원 나오셨습니다.',
        overlayText: ['여자친구 삐졌을 때 대처법'],
        note: {
          sceneRole: '갑질 시작',
          referenceDevice: '가격으로 갈등을 엽니다.',
          adaptationGuidance: '내 영상의 같은 기능 문장으로 바꿉니다.',
          sourceSpecificElements: ['5만 2천원'],
        },
        visualReference: {
          visualRole: '계산대 앞 대화',
          subjectFocus: '손님과 직원',
          shotComposition: '정면 투샷',
          cameraDistance: '미디엄샷',
          cameraMovement: '고정',
          keyAction: '가격을 듣고 따지는 행동',
          pacingNote: '짧게 끊어 긴장 유지',
          avoidCopyingSpecifics: ['순옥이'],
        },
      }],
    })

    expect(preparation.result?.sceneAdaptationDrafts?.[0]).toMatchObject({
      sceneNumber: 1,
      sceneCore: '갈등 시작',
      referenceScript: '5만 2천원 나오셨습니다.',
      editableScript: '5만 2천원 나오셨습니다.',
      overlayText: ['여자친구 삐졌을 때 대처법'],
      editableOverlayText: ['여자친구 삐졌을 때 대처법'],
    })
    expect(preparation.result?.fixedOverlayNote).toEqual({
      cardRole: '고정자막 카드 역할',
      editingGuidance: '전체 제목형 문구로 바꿔주세요.',
      sourceSpecificElements: ['여자친구 삐졌을 때 대처법'],
    })
  })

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
      body: '[인물/핵심 대상]와 [팀명/그룹명]의 이야기를 나누는 걸로 알려져 있는데',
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

    expect(preparation.result?.displayFramework[0]?.body).toBe('[핵심 상황]만 화면에 보이는 장면')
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

  it('preserves scene slot ids for duplicate placeholder labels', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [{
        slotId: 'slot-a',
        label: '핵심 상황',
        originalText: '감사제',
      }, {
        slotId: 'slot-b',
        label: '핵심 상황',
        originalText: '수주잔고 1.5조원 감소',
      }],
      displayFramework: {
        scenes: [{
          sceneId: 'scene-1',
          role: 'proof_or_demo',
          slotIds: ['slot-b'],
          spokenTranscript: '[핵심 상황] 대형 악재 터진 거 같은데요',
        }],
      },
      sourceMappings: [],
      generationContext: null,
    })

    expect(preparation.result?.displayFramework[0]?.slotIds).toEqual(['slot-b'])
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
        body: '어제 산 주식이 [핵심 상황]가 터져가지고',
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

  it('uses source mappings instead of duplicate labels when filtering visible slots', () => {
    const preparation = mapReferenceTemplatePreparation({
      preparationId: 'prep-a',
      status: 'COMPLETED',
      slots: [{
        slotId: 'slot-a',
        label: '[핵심 상황]',
        originalText: '감사제',
      }, {
        slotId: 'slot-b',
        label: '[핵심 상황]',
        originalText: '₩89,900',
      }],
      displayFramework: [{
        blockId: 'block-a',
        title: 'hook',
        body: '[핵심 상황] 오늘부터 시작!!',
      }],
      sourceMappings: [{
        slotId: 'slot-a',
        sceneId: 'reference_scene_1',
        originalText: '감사제',
      }],
      generationContext: null,
    })

    expect(preparation.result?.slots).toEqual([{
      slotId: 'slot-a',
      label: '[핵심 상황]',
      guide: '변경할 내용을 입력해주세요.',
      originalText: '감사제',
      source: 'ai',
    }])
  })
})
