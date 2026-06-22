import { describe, expect, it } from 'vitest'
import { mapShootingGuideToViewModel } from './mapShootingGuideToViewModel'
import type { ShootingGuide } from '@/lib/types/domain'

describe('mapShootingGuideToViewModel', () => {
  it('rewrites shot type and hides generic transition placeholders', () => {
    const viewModel = mapShootingGuideToViewModel({
      scenes: [
        {
          sceneNumber: 1,
          sceneName: 'reference_scene_1',
          startTimeSec: 0,
          endTimeSec: 2,
          description: '도입',
          visualGuide: '인물 상반신',
          shotType: '클로즈업',
          transition: '레퍼런스 scene 순서 유지',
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
    ])
    expect(viewModel.scenes[0]?.visualGuideItems[1]?.lines).toEqual([
      '얼굴이나 표정이 읽히도록 가까운 거리에서 촬영',
    ])
    expect(viewModel.scenes[0]?.visualGuideItems.some((item) => item.label === '전환')).toBe(false)
    expect(viewModel.scenes[0]?.planningBasisItems).toEqual([])
  })

  it('rewrites shot jargon inside AI directing text', () => {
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
          directorNote: '바스트 샷으로 시작하고 다음 컷은 풀샷으로 공간을 보여주세요.',
        },
      ],
    } satisfies ShootingGuide)

    const lines = viewModel.scenes[0]?.planningBasisItems[0]?.lines ?? []
    expect(lines.join(' ')).toContain('가슴 위까지 보이게 촬영')
    expect(lines.join(' ')).toContain('인물 전체와 주변 공간이 함께 보이도록 넓게 촬영')
    expect(lines.join(' ')).not.toContain('바스트 샷')
    expect(lines.join(' ')).not.toContain('풀샷')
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
})
