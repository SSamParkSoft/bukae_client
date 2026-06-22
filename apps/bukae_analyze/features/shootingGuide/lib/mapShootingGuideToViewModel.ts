import type { ShootingGuide } from '@/lib/types/domain'
import type {
  ShootingGuideViewModel,
  ShootingSceneContentItemViewModel,
  ShootingSceneViewModel,
} from '../types/viewModel'

export interface MapShootingGuideToViewModelOptions {
  finalScriptScenesById?: Record<string, string>
  finalOverlayScenesById?: Record<string, string[]>
}

function formatSceneName(name: string): string {
  // "scene_1_hook" → "hook", "scene_2_problem" → "problem"
  return name.replace(/^scene_\d+_/, '')
}

function formatDirectorNote(value: string): string[] {
  const trimmed = value.trim()
  if (!trimmed) return []

  const sentences = trimmed
    .replace(/(세요|니다)\.\s+/g, '$1.\n')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  return sentences.length > 0 ? sentences : [trimmed]
}

function formatSentenceBreaks(value: string): string[] {
  const trimmed = value.trim()
  if (!trimmed) return []

  const lines = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  return lines.length > 0 ? lines : [trimmed]
}

function isGenericReferencePlaceholder(value: string): boolean {
  return [
    '레퍼런스 scene 순서 유지',
    '레퍼런스 scene 역할 유지',
    '레퍼런스와 같은 장면 감정 유지',
    '레퍼런스 자막 흐름 유지',
    '레퍼런스 구도 유지',
    '레퍼런스 움직임 유지',
  ].includes(value.trim())
}

function replaceShotJargon(value: string): string {
  return value
    .replace(/익스트림\s*클로즈\s*업|익스트림\s*클로즈업/gi, '대상의 아주 작은 디테일까지 크게 보이게 촬영')
    .replace(/클로즈\s*업|클로즈업/gi, '얼굴이나 표정이 읽히도록 가까운 거리에서 촬영')
    .replace(/바스트\s*샷|바스트샷/gi, '가슴 위까지 보이게 촬영')
    .replace(/웨이스트\s*샷|웨이스트샷/gi, '허리 위까지 보이게 촬영')
    .replace(/미디엄\s*클로즈\s*업|미디엄\s*클로즈업/gi, '상반신과 표정이 함께 보이도록 촬영')
    .replace(/미디엄\s*샷|미디엄샷/gi, '상반신과 주변 상황이 함께 보이도록 촬영')
    .replace(/풀\s*샷|풀샷|와이드\s*샷|와이드샷/gi, '인물 전체와 주변 공간이 함께 보이도록 넓게 촬영')
    .replace(/디테일\s*샷|디테일샷/gi, '손동작이나 대상의 디테일이 보이도록 가까이 촬영')
}

function toContentItem(
  label: string,
  value: string | string[] | undefined
): ShootingSceneContentItemViewModel | null {
  if (Array.isArray(value)) {
    const lines = value
      .flatMap(formatSentenceBreaks)
      .filter((line) => !isGenericReferencePlaceholder(line))
      .filter(Boolean)

    return lines.length > 0 ? { label, lines } : null
  }

  if (!value?.trim() || isGenericReferencePlaceholder(value)) return null
  const lines = formatSentenceBreaks(value).filter((line) => !isGenericReferencePlaceholder(line))
  if (lines.length === 0) return null

  return {
    label,
    lines: lines.map(replaceShotJargon),
  }
}

function toRequiredContentItem(
  label: string,
  value: string | string[] | undefined,
  fallbackLabel: string
): ShootingSceneContentItemViewModel {
  return toContentItem(label, value) ?? { label, lines: [fallbackLabel], muted: true }
}

function compactItems(
  items: Array<ShootingSceneContentItemViewModel | null>
): ShootingSceneContentItemViewModel[] {
  return items.filter((item): item is ShootingSceneContentItemViewModel => item !== null)
}

function firstFilledText(...values: Array<string | string[] | undefined>): string | string[] | undefined {
  return values.find((value) => {
    if (Array.isArray(value)) return value.some((item) => item.trim())
    return Boolean(value?.trim())
  })
}

function getFinalScriptForScene(
  options: MapShootingGuideToViewModelOptions | undefined,
  sceneNumber: number,
  sceneName: string
): string | undefined {
  const finalScriptScenesById = options?.finalScriptScenesById
  if (!finalScriptScenesById) return undefined

  for (const key of [sceneName, `reference_scene_${sceneNumber}`, `SCENE_${sceneNumber}`]) {
    if (Object.prototype.hasOwnProperty.call(finalScriptScenesById, key)) {
      return finalScriptScenesById[key]?.trim() ?? ''
    }
  }

  return undefined
}

function getFinalOverlayForScene(
  options: MapShootingGuideToViewModelOptions | undefined,
  sceneNumber: number,
  sceneName: string
): string[] | undefined {
  const finalOverlayScenesById = options?.finalOverlayScenesById
  if (!finalOverlayScenesById) return undefined

  for (const key of [sceneName, `reference_scene_${sceneNumber}`, `SCENE_${sceneNumber}`]) {
    if (Object.prototype.hasOwnProperty.call(finalOverlayScenesById, key)) {
      return finalOverlayScenesById[key]
        ?.map((line) => line.trim())
        .filter(Boolean) ?? []
    }
  }

  return undefined
}

export function mapShootingGuideToViewModel(
  domain: ShootingGuide,
  options?: MapShootingGuideToViewModelOptions
): ShootingGuideViewModel {
  return {
    scenes: domain.scenes.map((scene): ShootingSceneViewModel => {
      const finalScript = getFinalScriptForScene(options, scene.sceneNumber, scene.sceneName)
      const finalOverlay = getFinalOverlayForScene(options, scene.sceneNumber, scene.sceneName)

      return {
        sceneKey: `${scene.sceneNumber}-${scene.sceneName}-${scene.startTimeSec}-${scene.endTimeSec}`,
        sceneLabel: `SCENE ${scene.sceneNumber} : ${formatSceneName(scene.sceneName)}`,
        durationLabel: `${scene.startTimeSec.toFixed(1)}s − ${scene.endTimeSec.toFixed(1)}s`,
        description: scene.description,
        visualGuideItems: compactItems([
          toContentItem('화면/피사체', scene.visualSubject ?? scene.visualGuide),
          toContentItem('샷 타입', scene.shotType),
          toContentItem('카메라', scene.cameraAction),
          toContentItem('전환', scene.transition),
          toContentItem('필수 노출', scene.mustShow),
        ]),
        audioScriptItems: compactItems([
          toRequiredContentItem(
            '스크립트',
            finalScript !== undefined
              ? finalScript
              : firstFilledText(scene.audioNarration, scene.audioScript),
            '스크립트가 없는 구간이에요'
          ),
        ]),
        fixedOverlayItems: compactItems([
          toContentItem('고정자막', finalOverlay),
        ]),
        subtitleScriptItems: compactItems([
          toRequiredContentItem('자막', firstFilledText(scene.subtitleText, scene.subtitleScript), '자막이 없는 구간이에요'),
        ]),
        planningBasisItems: compactItems([
          (() => {
            const raw = scene.directorNote ?? scene.planningBasis
            if (!raw?.trim() || isGenericReferencePlaceholder(raw)) return null
            return { label: 'AI 디렉팅', lines: formatDirectorNote(raw).map(replaceShotJargon), withBullet: true, withLeading: true }
          })(),
          toContentItem('감정 목표', scene.emotionTarget),
          toContentItem('증거 요구사항', scene.proofRequirement),
          toContentItem('증거 삽입', scene.proofInsertion),
        ]),
      }
    }),
  }
}
