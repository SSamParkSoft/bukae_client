'use client'

import { useEffect, useState } from 'react'
import { Captions, ChevronDown, MicVocal, RotateCcw } from 'lucide-react'
import type {
  ReferenceTemplateScriptSourceChoice,
  ScriptTracks,
} from '@/lib/types/domain'
import { formatScriptTimestamp } from '@/features/analysisPage/ui/ScriptTrackTab'
import { getScriptSourcePreview } from '../lib/scriptSourcePreview'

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

function TrackPreviewList({
  choice,
  sourceLabel,
  scriptTracks,
  isLoading,
  isError,
  onRetry,
}: {
  choice: ReferenceTemplateScriptSourceChoice
  sourceLabel: string
  scriptTracks: ScriptTracks | null
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  if (isLoading) {
    return (
      <p className="mt-4 font-14-rg text-white/55">
        스크립트 내용을 불러오는 중입니다.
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
        스크립트 다시 불러오기
      </button>
    )
  }

  if (!scriptTracks) {
    return (
      <p className="mt-4 font-14-rg text-white/55">
        독립 스크립트 데이터를 사용할 수 없어 선택할 수 없습니다.
      </p>
    )
  }

  const preview = getScriptSourcePreview(scriptTracks, choice)

  return (
    <div className="mt-4 space-y-3">
      {preview.fixedOverlays.length > 0 ? (
        <div className="rounded-lg border border-white/10 bg-black/20 p-4">
          <p className="mb-2 font-13-md text-white/45">고정자막</p>
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {preview.fixedOverlays.map((overlay) => (
              <span
                key={overlay.id}
                className="max-w-full truncate rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-12-rg text-white/65"
              >
                {overlay.text}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {preview.segments.length > 0 ? preview.segments.map((segment) => (
        <article
          key={`${choice}-${segment.id}`}
          className="rounded-lg border border-white/10 bg-black/20 p-4"
        >
          <div className="mb-2 flex items-center gap-3">
            <time className="font-12-md tabular-nums text-white/45" dateTime={segment.startTimeSec.toString()}>
              {formatScriptTimestamp(segment.startTimeSec)}
            </time>
            <span className="font-13-md text-white/55">{sourceLabel}</span>
          </div>
          <p className="font-15-rg leading-6 text-white/80">{segment.text}</p>
        </article>
      )) : (
        <p className="rounded-lg border border-dashed border-white/10 px-4 py-6 font-14-rg text-white/50">
          {sourceLabel} 내용이 확인되지 않았습니다.
        </p>
      )}
    </div>
  )
}

export function CreationModeSelection({
  selectedSourceChoice,
  scriptTracks,
  isScriptTracksLoading,
  isScriptTracksError,
  onRetryScriptTracks,
  onSelectScriptSource,
}: {
  selectedSourceChoice: ReferenceTemplateScriptSourceChoice | null
  scriptTracks: ScriptTracks | null
  isScriptTracksLoading: boolean
  isScriptTracksError: boolean
  onRetryScriptTracks: () => void
  onSelectScriptSource: (choice: ReferenceTemplateScriptSourceChoice) => void
}) {
  const [isHydrated, setIsHydrated] = useState(false)
  const [expandedChoices, setExpandedChoices] = useState<ExpandedSourceChoices>({
    subtitle: false,
    narration: false,
  })
  const isSubtitleDominant = scriptTracks?.transcriptMode === 'subtitle_dominant'
  const isUnavailable = !scriptTracks && !isScriptTracksLoading && !isScriptTracksError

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
          const isChoiceDisabled = isUnavailable || isNarrationDisabled
          const isSelected = selectedSourceChoice === option.choice && !isChoiceDisabled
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
                disabled={!isHydrated || isChoiceDisabled}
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
                  {isUnavailable
                    ? '독립 스크립트 데이터를 사용할 수 없어 선택할 수 없습니다.'
                    : isNarrationDisabled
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
                <TrackPreviewList
                  choice={option.choice}
                  sourceLabel={option.sourceLabel}
                  scriptTracks={scriptTracks}
                  isLoading={isScriptTracksLoading}
                  isError={isScriptTracksError}
                  onRetry={onRetryScriptTracks}
                />
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}
