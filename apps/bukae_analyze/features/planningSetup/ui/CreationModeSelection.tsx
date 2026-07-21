'use client'

import { useEffect, useState } from 'react'
import { Captions, ChevronDown, MicVocal, RotateCcw } from 'lucide-react'
import type {
  ReferenceTemplateScriptSourceChoice,
  SceneTranscriptItem,
  SceneTranscriptsResult,
} from '@/lib/types/domain'
import { getSceneScriptSourcePreviewText } from '../lib/scriptSourcePreview'

type ExpandedSourceChoices = Record<ReferenceTemplateScriptSourceChoice, boolean>

const SCRIPT_SOURCE_OPTIONS = [
  {
    choice: 'subtitle' as const,
    title: '자막 활용하기',
    sourceLabel: '자막',
    description: '레퍼런스 영상의 화면 자막과 표시 스크립트를 바탕으로 제작할게요.',
    icon: Captions,
  },
  {
    choice: 'narration' as const,
    title: '나레이션 활용하기',
    sourceLabel: '나레이션',
    description: '레퍼런스 영상에서 말로 전달된 나레이션을 바탕으로 제작할게요.',
    icon: MicVocal,
  },
]

// TODO(reference_mood): 감성으로 만들기 플로우는 장기 보류 상태다.
// `CreationMode`의 `reference_mood` 값은 추후 재개 가능성을 위해 삭제하지 않는다.

function getOverlayText(scene: SceneTranscriptItem): string[] {
  return (scene.overlayText ?? [])
    .map((overlay) => overlay.trim())
    .filter(Boolean)
}

function FixedOverlayBadges({ scene }: { scene: SceneTranscriptItem }) {
  const overlayText = getOverlayText(scene)

  if (overlayText.length === 0) return null

  return (
    <div className="mb-3 flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="shrink-0 font-12-md text-white/45">고정자막:</span>
      {overlayText.map((overlay) => (
        <span
          key={overlay}
          className="max-w-full truncate rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-12-rg text-white/65"
          title={overlay}
        >
          {overlay}
        </span>
      ))}
    </div>
  )
}

function ScenePreviewList({
  choice,
  sourceLabel,
  sceneTranscripts,
  isLoading,
  isError,
  onRetry,
}: {
  choice: ReferenceTemplateScriptSourceChoice
  sourceLabel: string
  sceneTranscripts: SceneTranscriptsResult | null
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  if (isLoading) {
    return (
      <p className="mt-4 font-14-rg text-white/55">
        씬별 내용을 불러오는 중입니다.
      </p>
    )
  }

  if (isError) {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 font-14-md text-highlight"
      >
        <RotateCcw size={14} strokeWidth={2} aria-hidden />
        씬별 내용 다시 불러오기
      </button>
    )
  }

  if (!sceneTranscripts?.available || sceneTranscripts.scenes.length === 0) {
    return (
      <p className="mt-4 font-14-rg text-white/55">
        Step1 분석에서 확인된 씬별 자막 정보가 없습니다.
      </p>
    )
  }

  return (
    <div className="mt-4 space-y-3">
      {sceneTranscripts.scenes.map((scene) => {
        const previewText = getSceneScriptSourcePreviewText(scene, choice)

        return (
          <article
            key={`${choice}-${scene.sceneNumber}`}
            className="rounded-lg border border-white/10 bg-black/20 p-4"
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="font-14-md text-white">Scene {scene.sceneNumber}</p>
              {scene.timeRange ? (
                <p className="font-12-rg text-white/45">{scene.timeRange}</p>
              ) : null}
            </div>
            {scene.sceneRole || scene.visualSummary ? (
              <p className="mb-3 font-13-rg leading-5 text-white/50">
                {scene.sceneRole ?? scene.visualSummary}
              </p>
            ) : null}
            <FixedOverlayBadges scene={scene} />
            <p className="font-15-rg leading-6 text-white/80">
              {previewText || `${sourceLabel} 내용이 확인되지 않았습니다.`}
            </p>
          </article>
        )
      })}
    </div>
  )
}

export function CreationModeSelection({
  selectedSourceChoice,
  sceneTranscripts,
  isSceneTranscriptsLoading,
  isSceneTranscriptsError,
  onRetrySceneTranscripts,
  onSelectScriptSource,
}: {
  selectedSourceChoice: ReferenceTemplateScriptSourceChoice | null
  sceneTranscripts: SceneTranscriptsResult | null
  isSceneTranscriptsLoading: boolean
  isSceneTranscriptsError: boolean
  onRetrySceneTranscripts: () => void
  onSelectScriptSource: (choice: ReferenceTemplateScriptSourceChoice) => void
}) {
  const [isHydrated, setIsHydrated] = useState(false)
  const [expandedChoices, setExpandedChoices] = useState<ExpandedSourceChoices>({
    subtitle: false,
    narration: false,
  })
  const isSubtitleDominant = sceneTranscripts?.transcriptMode === 'subtitle_dominant'

  useEffect(() => {
    setIsHydrated(true)
  }, [])

  return (
    <section className="mx-6 mb-10">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="font-16-md text-highlight">제작 방식 선택</p>
          <h2 className="mt-1 font-28-md text-white">어떤 스크립트를 활용할까요?</h2>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {SCRIPT_SOURCE_OPTIONS.map((option) => {
          const Icon = option.icon
          const isNarrationDisabled = isSubtitleDominant && option.choice === 'narration'
          const isSelected = selectedSourceChoice === option.choice && !isNarrationDisabled
          const isExpanded = expandedChoices[option.choice]

          return (
            <article
              key={option.choice}
              className={`min-h-[220px] rounded-lg border p-6 text-left transition-colors ${
                isSelected
                  ? 'border-highlight bg-highlight/15'
                  : isNarrationDisabled
                    ? 'border-white/10 bg-white/[0.04]'
                  : 'border-white/15 bg-white/8 hover:border-white/35 hover:bg-white/12'
              }`}
            >
              <button
                type="button"
                disabled={!isHydrated || isNarrationDisabled}
                onClick={() => {
                  if (isNarrationDisabled) return
                  onSelectScriptSource(option.choice)
                }}
                className="block w-full text-left disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="mb-6 flex h-20 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-10 text-white" strokeWidth={1.5} aria-hidden />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-24-md text-white">{option.title}</h3>
                  {isSelected ? (
                    <span className="rounded-full border border-highlight/40 bg-highlight/15 px-3 py-1 font-13-md text-highlight">
                      선택됨
                    </span>
                  ) : isNarrationDisabled ? (
                    <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 font-13-md text-white/50">
                      선택 불가
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 font-16-rg leading-6 text-white/65">
                  {isNarrationDisabled
                    ? '이 레퍼런스는 자막 중심 영상이라 나레이션 기반 제작은 사용할 수 없어요.'
                    : option.description}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setExpandedChoices((current) => ({
                    ...current,
                    [option.choice]: !current[option.choice],
                  }))
                }
                className="mt-5 inline-flex items-center gap-2 font-14-md text-white/80 transition-colors hover:text-white"
                aria-expanded={isExpanded}
              >
                자세히 보기
                <ChevronDown
                  size={16}
                  strokeWidth={2}
                  aria-hidden
                  className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                />
              </button>

              {isExpanded ? (
                <ScenePreviewList
                  choice={option.choice}
                  sourceLabel={option.sourceLabel}
                  sceneTranscripts={sceneTranscripts}
                  isLoading={isSceneTranscriptsLoading}
                  isError={isSceneTranscriptsError}
                  onRetry={onRetrySceneTranscripts}
                />
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}
