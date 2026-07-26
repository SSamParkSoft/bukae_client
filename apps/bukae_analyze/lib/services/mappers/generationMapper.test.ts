import { describe, expect, it } from 'vitest'
import { mapGeneration, mapGenerationStartToDto } from './generationMapper'

describe('mapGenerationStartToDto', () => {
  it('preserves reference template generation payload when present', () => {
    const dto = mapGenerationStartToDto({
      briefVersionId: 'brief-a',
      platformType: 'YOUTUBE',
      generationMode: 'single',
      variantCount: 1,
      selectedCreationMode: 'reference_template',
      referenceTemplate: {
        preparationId: 'prep-a',
        displayFramework: [{ blockId: 'block-a', title: 'Hook', body: '원문' }],
        finalScriptScenes: [{ sceneId: 'block-a', title: 'Hook', script: '새 문장' }],
        replacementDirectives: [{
          slotId: 'custom-a',
          label: '사용자 지정',
          originalText: '원문',
          replacementText: '새 문장',
          source: 'custom',
          applyTo: ['script', 'visualGuide', 'directorComment'],
        }],
        aiSlots: [],
        customSlots: [{
          slotId: 'custom-a',
          label: '사용자 지정',
          guide: '변경할 내용을 입력해주세요.',
          originalText: '원문',
          source: 'custom',
        }],
        slotValues: { 'custom-a': '새 문장' },
        generationContext: { source: 'template' },
      },
    })

    expect(dto.selectedCreationMode).toBe('reference_template')
    expect(dto.platformType).toBe('YOUTUBE')
    expect(dto.referenceTemplatePreparationId).toBe('prep-a')
    expect(dto.referenceTemplatePayload?.finalScriptScenes).toEqual([
      { sceneId: 'block-a', title: 'Hook', script: '새 문장' },
    ])
    expect(dto.referenceTemplatePayload?.slotValues).toEqual({ 'custom-a': '새 문장' })
    expect(dto.referenceTemplatePayload?.replacementDirectives).toEqual([{
      slotId: 'custom-a',
      label: '사용자 지정',
      originalText: '원문',
      replacementText: '새 문장',
      source: 'custom',
      applyTo: ['script', 'visualGuide', 'directorComment'],
    }])
    expect(dto.referenceTemplatePayload?.slots).toEqual([
      {
        slotId: 'custom-a',
        label: '사용자 지정',
        guide: '변경할 내용을 입력해주세요.',
        originalText: '원문',
        source: 'custom',
      },
    ])
  })
})

describe('mapGeneration script source compatibility', () => {
  it('prefers canonical script over separated narration and subtitle fields', () => {
    const generation = mapGeneration({
      generationRequestId: 'generation-a',
      generationStatus: 'COMPLETED',
      guidePreview: {
        scenes: [
          {
            scene_number: 1,
            subject: '제품 소개',
            script: '이 크림은 바르면 바로 산뜻해요',
            script_source: 'narration',
            narration: '구형 나레이션',
            subtitle_text: '구형 자막',
          },
        ],
      },
    })

    expect(generation.shootingGuide?.scenes[0]?.audioScript).toBe('이 크림은 바르면 바로 산뜻해요')
    expect(generation.shootingGuide?.scenes[0]?.audioNarration).toBe('이 크림은 바르면 바로 산뜻해요')
    expect(generation.shootingGuide?.scenes[0]?.subtitleScript).toBe('구형 자막')
  })

  it('keeps subtitle fallback when canonical script is subtitle-sourced', () => {
    const generation = mapGeneration({
      generationRequestId: 'generation-a',
      generationStatus: 'COMPLETED',
      guidePreview: {
        scenes: [
          {
            scene_number: 1,
            subject: '자막 중심 장면',
            script: '3초 만에 흡수되는 선크림',
            script_source: 'subtitle',
            subtitle_text: '구형 자막',
          },
        ],
      },
    })

    expect(generation.shootingGuide?.scenes[0]?.audioScript).toBe('3초 만에 흡수되는 선크림')
    expect(generation.shootingGuide?.scenes[0]?.subtitleScript).toBe('3초 만에 흡수되는 선크림')
  })

  it('uses display script as the canonical fallback', () => {
    const generation = mapGeneration({
      generationRequestId: 'generation-a',
      generationStatus: 'COMPLETED',
      guidePreview: {
        scenes: [
          {
            scene_number: 1,
            subject: '표시 스크립트 장면',
            display_script: '화면에 보이는 핵심 문구',
            script_source: 'subtitle',
            on_screen_text: '구형 화면 자막',
          },
        ],
      },
    })

    expect(generation.shootingGuide?.scenes[0]?.audioScript).toBe('화면에 보이는 핵심 문구')
    expect(generation.shootingGuide?.scenes[0]?.subtitleScript).toBe('화면에 보이는 핵심 문구')
  })

  it('maps optional scene reference captures from guide preview', () => {
    const generation = mapGeneration({
      generationRequestId: 'generation-a',
      generationStatus: 'COMPLETED',
      guidePreview: {
        scenes: [
          {
            scene_no: 1,
            subject: '결과 선공개',
            narration: '바로 보여드릴게요',
            reference_captures: [
              {
                image_path: 'projects/project-1/generations/generation-1/reference-captures/scene-001-01.webp',
                image_url: 'https://storage.test/scene-001-01.webp',
                timestamp_sec: 1.2,
                label: '00:01',
              },
            ],
          },
        ],
      },
    })

    expect(generation.shootingGuide?.scenes[0]?.referenceCaptures).toEqual([
      {
        imageUrl: 'https://storage.test/scene-001-01.webp',
        timestampSec: 1.2,
        label: '00:01',
      },
    ])
  })

  it('omits captures without image_url instead of deriving one from image_path', () => {
    const generation = mapGeneration({
      generationRequestId: 'generation-a',
      generationStatus: 'COMPLETED',
      guidePreview: {
        scenes: [
          {
            scene_no: 1,
            subject: '결과 선공개',
            narration: '바로 보여드릴게요',
            reference_captures: [
              {
                image_path: 'projects/project-1/generations/generation-a/reference-captures/scene-001-01.webp',
                timestamp_sec: 1.2,
                label: '00:01',
              },
            ],
          },
        ],
      },
    })

    expect(generation.shootingGuide?.scenes[0]?.referenceCaptures).toEqual([])
  })

  it.each(['imageUrl', 'url', 'public_url', 'publicUrl', 'image_path'])(
    'omits captures that only provide the non-canonical %s field',
    (key) => {
      const generation = mapGeneration({
        generationRequestId: 'generation-a',
        generationStatus: 'COMPLETED',
        guidePreview: {
          scenes: [
            {
              scene_no: 1,
              subject: '결과 선공개',
              reference_captures: [{
                [key]: 'https://storage.test/non-canonical.webp',
                timestamp_sec: 1.2,
                label: '00:01',
              }],
            },
          ],
        },
      })

      expect(generation.shootingGuide?.scenes[0]?.referenceCaptures).toEqual([])
    },
  )
})
