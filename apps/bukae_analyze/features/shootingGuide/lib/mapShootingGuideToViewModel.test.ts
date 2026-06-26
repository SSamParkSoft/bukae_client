import { describe, expect, it } from 'vitest'
import { mapShootingGuideToViewModel } from './mapShootingGuideToViewModel'
import type { ShootingGuide } from '@/lib/types/domain'

describe('mapShootingGuideToViewModel', () => {
  it('preserves shot type and transition labels without display-layer rewriting', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 1,
          sceneName: 'reference_scene_1',
          startTimeSec: 0,
          endTimeSec: 2,
          description: '도입',
          visualGuide: '인물 상반신',
          shotType: '방문자가 음식 전체와 매장 분위기를 함께 볼 수 있게 촬영',
          transition: '바로 다음 장면으로 전환',
          subtitleScript: '',
          audioScript: '대사',
          planningBasis: '레퍼런스 scene 순서 유지',
          emotionTarget: '레퍼런스와 같은 장면 감정 유지',
        },
      ],
    } satisfies ShootingGuide)

    expect(viewModel.scenes[0]?.visualGuideItems.map((item) => item.label)).toEqual([
      '화면/피사체',
      '샷 타입',
      '전환',
    ])
    expect(viewModel.scenes[0]?.visualGuideItems[1]?.lines).toEqual([
      '방문자가 음식 전체와 매장 분위기를 함께 볼 수 있게 촬영',
    ])
    expect(viewModel.scenes[0]?.visualGuideItems[2]?.lines).toEqual(['바로 다음 장면으로 전환'])
    expect(viewModel.scenes[0]?.planningBasisItems).toEqual([])
  })

  it('does not rewrite AI directing text in the display layer', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 1,
          sceneName: 'reference_scene_1',
          startTimeSec: 0,
          endTimeSec: 2,
          description: '도입',
          visualGuide: '인물',
          subtitleScript: '',
          audioScript: '대사',
          planningBasis: '촬영 지시',
          directorNote: '방문자가 음식 전체와 매장 분위기를 함께 볼 수 있게 촬영하세요.',
        },
      ],
    } satisfies ShootingGuide)

    const lines = viewModel.scenes[0]?.planningBasisItems[0]?.lines ?? []
    expect(lines).toEqual(['방문자가 음식 전체와 매장 분위기를 함께 볼 수 있게 촬영하세요.'])
  })

  it('uses audioScript when audioNarration is an empty string', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 5,
          sceneName: 'reference_scene_5',
          startTimeSec: 25,
          endTimeSec: 28,
          description: '마무리',
          visualGuide: '레퍼런스 구도 유지',
          subtitleScript: '',
          audioScript: '제가 입은 실물 핏은 다음 릴스에서 확인하세요!! 곧 업로드할 예정!!',
          planningBasis: '다음 콘텐츠에 대한 기대감을 만듭니다.',
          audioNarration: '',
        },
      ],
    } satisfies ShootingGuide)

    expect(viewModel.scenes[0]?.audioScriptItems).toEqual([
      {
        label: '스크립트',
        lines: ['제가 입은 실물 핏은 다음 릴스에서 확인하세요!! 곧 업로드할 예정!!'],
      },
    ])
  })

  it('uses final reference template script instead of AI-generated scene script', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 10,
          sceneName: 'reference_scene_10',
          startTimeSec: 56.6,
          endTimeSec: 60,
          description: '마무리',
          visualGuide: '투자 결과 화면',
          subtitleScript: '서버 자막 원문',
          audioScript: '삭제된 문장이 AI 결과에서 복원됨',
          planningBasis: '불안감을 남깁니다.',
          audioNarration: '삭제된 문장이 narration에 있음',
        },
      ],
    } satisfies ShootingGuide, {
      finalScriptScenesById: {
        reference_scene_10: '',
      },
    })

    expect(viewModel.scenes[0]?.audioScriptItems).toEqual([
      {
        label: '스크립트',
        lines: ['스크립트가 없는 구간이에요'],
        muted: true,
      },
    ])
  })

  it('maps final reference template fixed overlays by scene', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 1,
          sceneName: 'reference_scene_1',
          startTimeSec: 0,
          endTimeSec: 2,
          description: '도입',
          visualGuide: '정면 클로즈업',
          subtitleScript: '',
          audioScript: '대사',
          planningBasis: '상대 반응을 보여줍니다.',
        },
      ],
    } satisfies ShootingGuide, {
      finalOverlayScenesById: {
        reference_scene_1: ['수정된 고정자막'],
      },
    })

    expect(viewModel.scenes[0]?.fixedOverlayItems).toEqual([
      {
        label: '고정자막',
        lines: ['수정된 고정자막'],
      },
    ])
  })

  it('passes optional reference captures to the scene view model', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 1,
          sceneName: 'reference_scene_1',
          startTimeSec: 0,
          endTimeSec: 3,
          description: '도입',
          visualGuide: '결과 화면',
          subtitleScript: '',
          audioScript: '대사',
          planningBasis: '훅을 강조합니다.',
          referenceCaptures: [
            {
              imageUrl: 'https://storage.test/scene-001-01.webp',
              timestampSec: 1.2,
              label: '00:01',
            },
          ],
        },
      ],
    } satisfies ShootingGuide)

    expect(viewModel.scenes[0]?.referenceCaptures).toEqual([
      {
        imageUrl: 'https://storage.test/scene-001-01.webp',
        timestampSec: 1.2,
        label: '00:01',
      },
    ])
  })
})
