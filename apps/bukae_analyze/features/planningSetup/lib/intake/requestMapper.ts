import type {
  PlanningSetupAnswers,
  ReferenceTemplateScriptSourceChoice,
  VideoCategory,
} from '@/lib/types/domain'
import { resolveTargetDurationSec } from './duration'

const FACE_EXPOSURE_PLAN_MAP: Record<Exclude<PlanningSetupAnswers['faceExposure'], null>, string> = {
  'face-cam': 'face-cam',
  'part-shot': 'hands-only',
  voiceover: 'voiceover',
  'no-face': 'custom',
}

function trim(value: string): string {
  return value.trim()
}

function resolveCategory(answers: PlanningSetupAnswers): VideoCategory {
  if (!answers.category || answers.category === 'custom') {
    throw new Error('기획 프리세팅 입력값이 올바르지 않습니다.')
  }

  return answers.category
}

function resolveCategoryCustom(): string {
  return ''
}

function resolveFaceExposurePlan(answers: PlanningSetupAnswers): string | null {
  if (!answers.faceExposure) {
    return null
  }

  return FACE_EXPOSURE_PLAN_MAP[answers.faceExposure]
}

function resolveFaceExposureCustom(answers: PlanningSetupAnswers): string {
  if (answers.faceExposure === 'no-face') {
    return trim(answers.faceExposureCustom)
  }

  return ''
}

export function mapPlanningSetupAnswersToIntakeRequest(
  answers: PlanningSetupAnswers
) {
  const targetDurationSec = resolveTargetDurationSec(answers)
  const faceExposurePlan = resolveFaceExposurePlan(answers)
  const referenceFocusPoint = trim(answers.referenceFocusPoint)

  if (targetDurationSec === null || faceExposurePlan === null) {
    throw new Error('기획 프리세팅 입력값이 올바르지 않습니다.')
  }

  return {
    category: resolveCategory(answers),
    payload: {
      categoryCustom: resolveCategoryCustom(),
      faceExposurePlan,
      faceExposureCustom: resolveFaceExposureCustom(answers),
      targetDurationSec,
      shootPlanned: answers.shooting === 'yes',
      shootEnvironment: answers.shooting === 'yes' ? trim(answers.shootingEnvironment) : '',
      coreMaterial: trim(answers.coreMaterial),
      referenceUsageMode: answers.referenceUsageMode,
      ...(referenceFocusPoint ? { referenceFocusPoint } : {}),
    },
  }
}

export function mapReferenceTemplateSelectionToIntakeRequest(
  scriptSourceChoice: ReferenceTemplateScriptSourceChoice
) {
  return {
    category: 'product-promo' as const,
    payload: {
      categoryCustom: '',
      faceExposurePlan: 'custom',
      faceExposureCustom: '레퍼런스 템플릿 기반 구성',
      targetDurationSec: 30,
      shootPlanned: false,
      shootEnvironment: '',
      coreMaterial: '레퍼런스 템플릿을 기반으로 콘텐츠를 구성합니다.',
      referenceUsageMode: 'structure_transfer' as const,
      referenceFocusPoint: scriptSourceChoice === 'subtitle'
        ? '레퍼런스의 자막 흐름과 씬 구성을 템플릿으로 활용'
        : '레퍼런스의 나레이션 흐름과 씬 구성을 템플릿으로 활용',
      selectedCreationMode: 'reference_template' as const,
      scriptSourceChoice,
    },
  }
}
