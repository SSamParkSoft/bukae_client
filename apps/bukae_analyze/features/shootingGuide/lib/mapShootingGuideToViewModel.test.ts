import { describe, expect, it } from 'vitest'
import { mapShootingGuideToViewModel } from './mapShootingGuideToViewModel'
import type { ShootingGuide } from '@/lib/types/domain'

describe('mapShootingGuideToViewModel', () => {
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
})
