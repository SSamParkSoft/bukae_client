import { describe, expect, it } from 'vitest'
import type { PlanningSetupAnswers } from '@/lib/types/domain'
import {
  mapPlanningSetupAnswersToIntakeRequest,
  mapReferenceTemplateSelectionToIntakeRequest,
} from './requestMapper'

function createValidAnswers(overrides: Partial<PlanningSetupAnswers> = {}): PlanningSetupAnswers {
  return {
    category: 'product-promo',
    categoryCustom: '',
    faceExposure: 'voiceover',
    faceExposureCustom: '',
    videoLength: '15-30s',
    videoLengthCustom: '',
    shooting: null,
    shootingEnvironment: '',
    coreMaterial: '핵심 소재',
    referenceUsageMode: 'inspiration_only',
    referenceFocusPoint: '',
    ...overrides,
  }
}

describe('mapPlanningSetupAnswersToIntakeRequest', () => {
  it('uses the selected frontend category key as the intake category', () => {
    expect(mapPlanningSetupAnswersToIntakeRequest(createValidAnswers({
      category: 'review',
    })).category).toBe('review')

    expect(mapPlanningSetupAnswersToIntakeRequest(createValidAnswers({
      category: 'tutorial',
    })).category).toBe('tutorial')
  })

  it('rejects custom category because intake category must be canonical', () => {
    expect(() => mapPlanningSetupAnswersToIntakeRequest(createValidAnswers({
      category: 'custom',
      categoryCustom: '직접 입력',
    }))).toThrow('기획 프리세팅 입력값이 올바르지 않습니다.')
  })

  it('maps reference transfer fields with a trimmed optional focus point', () => {
    expect(mapPlanningSetupAnswersToIntakeRequest(createValidAnswers({
      referenceUsageMode: 'structure_transfer',
      referenceFocusPoint: '  첫 3초 후킹  ',
    })).payload).toMatchObject({
      referenceUsageMode: 'structure_transfer',
      referenceFocusPoint: '첫 3초 후킹',
    })

    expect(mapPlanningSetupAnswersToIntakeRequest(createValidAnswers({
      referenceFocusPoint: ' ',
    })).payload).not.toHaveProperty('referenceFocusPoint')
  })

  it('creates a canonical intake request for the subtitle reference template flow', () => {
    expect(mapReferenceTemplateSelectionToIntakeRequest('subtitle')).toEqual({
      category: 'product-promo',
      payload: {
        categoryCustom: '',
        faceExposurePlan: 'custom',
        faceExposureCustom: '레퍼런스 템플릿 기반 구성',
        targetDurationSec: 30,
        shootPlanned: false,
        shootEnvironment: '',
        coreMaterial: '레퍼런스 템플릿을 기반으로 콘텐츠를 구성합니다.',
        referenceUsageMode: 'structure_transfer',
        referenceFocusPoint: '레퍼런스의 자막 흐름과 씬 구성을 템플릿으로 활용',
        selectedCreationMode: 'reference_template',
        scriptSourceChoice: 'subtitle',
      },
    })
  })

  it('creates a canonical intake request for the narration reference template flow', () => {
    expect(mapReferenceTemplateSelectionToIntakeRequest('narration').payload).toMatchObject({
      referenceFocusPoint: '레퍼런스의 나레이션 흐름과 씬 구성을 템플릿으로 활용',
      selectedCreationMode: 'reference_template',
      scriptSourceChoice: 'narration',
    })
  })
})
