import type {
  ReferenceTemplateScriptSourceChoice,
  SceneTranscriptItem,
} from '@/lib/types/domain'

export function getScriptSourceChoiceLabel(
  choice: ReferenceTemplateScriptSourceChoice
): string {
  return choice === 'subtitle' ? '자막' : '나레이션'
}

export function getSceneScriptSourcePreviewText(
  scene: SceneTranscriptItem,
  choice: ReferenceTemplateScriptSourceChoice
): string {
  const value = choice === 'subtitle'
    ? scene.displayScript
    : scene.spokenTranscript

  return value?.trim() ?? ''
}
