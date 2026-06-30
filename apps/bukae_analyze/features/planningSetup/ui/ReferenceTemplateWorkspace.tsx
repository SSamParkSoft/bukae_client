'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { FileWarning } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import type {
  ReferenceTemplateFixedOverlayNote,
  ReferenceTemplateSceneAdaptationDraft,
  SceneTranscriptsResult,
} from '@/lib/types/domain'
import type { ReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'

const SCROLL_AREA_CLASSNAME = 'h-full space-y-4 overflow-y-scroll pr-6 [scrollbar-color:rgba(255,255,255,0.45)_rgba(255,255,255,0.12)] [scrollbar-gutter:stable] [scrollbar-width:auto] [&::-webkit-scrollbar]:block [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-white/45 [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/12'
const PANEL_CLASSNAME = 'flex h-[calc(100vh-260px)] min-h-[520px] min-w-0 flex-col overflow-hidden rounded-lg border border-white/12 bg-white/6 p-5'

type SelectedDraftTarget =
  | { type: 'overlay' }
  | { type: 'scene'; sceneNumber: number }

export interface FixedOverlayDraft {
  referenceOverlayText: string[]
  editableOverlayText: string[]
  targetSceneNumbers: number[]
}

export interface FixedOverlayDraftItem {
  referenceText: string
  editableText: string
  targetSceneNumbers: number[]
}

function PersistentScrollArea({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-0 flex-1">
      <div className={SCROLL_AREA_CLASSNAME}>{children}</div>
    </div>
  )
}

function sceneKey(scene: ReferenceTemplateSceneAdaptationDraft): string {
  return `${scene.sceneNumber}-${scene.role}-${scene.timeRange}`
}

function formatTargetSceneNumbers(sceneNumbers: number[]): string {
  if (sceneNumbers.length === 0) return '없음'
  return sceneNumbers.map((sceneNumber) => `Scene ${sceneNumber}`).join(', ')
}

function uniqueText(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)))
}

export function buildFixedOverlayItems(overlayDraft: FixedOverlayDraft): FixedOverlayDraftItem[] {
  const itemCount = Math.max(
    overlayDraft.referenceOverlayText.length,
    overlayDraft.editableOverlayText.length
  )

  if (itemCount === 0) return []

  return Array.from({ length: itemCount }, (_, index) => {
    const referenceText = overlayDraft.referenceOverlayText[index] ?? ''
    const editableText = overlayDraft.editableOverlayText[index] ?? referenceText

    return {
      referenceText,
      editableText,
      targetSceneNumbers: overlayDraft.targetSceneNumbers,
    }
  })
}

function preserveEditableOverlayText(
  referenceOverlayText: string[],
  scenesWithOverlay: ReferenceTemplateSceneAdaptationDraft[]
): string[] {
  const editableOverlaySource = scenesWithOverlay
    .map((scene) => scene.editableOverlayText)
    .reduce<string[]>((longest, current) => (
      current.length > longest.length ? current : longest
    ), [])

  return referenceOverlayText.map((referenceText, index) => (
    editableOverlaySource[index] ?? referenceText
  ))
}

export function buildFixedOverlayDraft(
  scenes: ReferenceTemplateSceneAdaptationDraft[],
  sceneTranscripts: SceneTranscriptsResult | null
): FixedOverlayDraft | null {
  const scenesWithOverlay = scenes.filter((scene) => (
    scene.overlayText.length > 0 || scene.editableOverlayText.length > 0
  ))

  if (scenesWithOverlay.length === 0) {
    const transcriptScenesWithOverlay = sceneTranscripts?.scenes.filter((scene) => (
      (scene.overlayText ?? []).length > 0
    )) ?? []
    const referenceOverlayText = uniqueText(
      transcriptScenesWithOverlay.flatMap((scene) => scene.overlayText ?? [])
    )

    if (referenceOverlayText.length === 0) return null

    const targetSceneNumbers = transcriptScenesWithOverlay
      .map((scene) => scene.sceneNumber)
      .filter((sceneNumber) => scenes.some((scene) => scene.sceneNumber === sceneNumber))

    return {
      referenceOverlayText,
      editableOverlayText: referenceOverlayText,
      targetSceneNumbers: targetSceneNumbers.length > 0
        ? targetSceneNumbers
        : scenes.map((scene) => scene.sceneNumber),
    }
  }

  const referenceOverlayText = uniqueText(
    scenesWithOverlay.flatMap((scene) => scene.overlayText)
  )
  const editableOverlayText = preserveEditableOverlayText(referenceOverlayText, scenesWithOverlay)

  return {
    referenceOverlayText,
    editableOverlayText,
    targetSceneNumbers: scenesWithOverlay.map((scene) => scene.sceneNumber),
  }
}

function resolveInitialScene(
  scenes: ReferenceTemplateSceneAdaptationDraft[],
  selectedSceneNumber: number | null
): ReferenceTemplateSceneAdaptationDraft | null {
  if (scenes.length === 0) return null
  return scenes.find((scene) => scene.sceneNumber === selectedSceneNumber) ?? scenes[0] ?? null
}

function SceneCard({
  scene,
  isSelected,
  onSelect,
  onChange,
}: {
  scene: ReferenceTemplateSceneAdaptationDraft
  isSelected: boolean
  onSelect: () => void
  onChange: (value: string) => void
}) {
  return (
    <article
      className={[
        'rounded-lg border bg-black/20 p-4 transition-colors',
        isSelected ? 'border-highlight/45' : 'border-white/10 hover:border-white/18',
      ].join(' ')}
      onFocus={onSelect}
      onClick={onSelect}
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-18-md text-white">Scene {scene.sceneNumber}</h3>
        <span className="font-14-md text-highlight/90">({scene.role || 'scene'})</span>
        {scene.timeRange ? (
          <span className="ml-auto font-13-rg text-white/36">{scene.timeRange}</span>
        ) : null}
      </div>

      <div className="mt-4">
        <p className="font-13-md text-white/42">씬 핵심</p>
        <p className="mt-1 whitespace-pre-wrap font-15-rg leading-6 text-white/76">
          {scene.sceneCore || '이 씬의 핵심을 분석 중입니다.'}
        </p>
      </div>

      <div className="mt-4 opacity-55">
        <p className="font-13-md text-white/50">레퍼런스 대사</p>
        <p className="mt-1 whitespace-pre-wrap font-15-rg leading-6 text-white">
          {scene.referenceScript || '레퍼런스 대사가 감지되지 않았습니다.'}
        </p>
      </div>

      <textarea
        value={scene.editableScript}
        onChange={(event) => onChange(event.target.value)}
        rows={Math.max(3, Math.min(8, scene.editableScript.split('\n').length + 2))}
        className="mt-4 w-full resize-y rounded-lg border border-white/14 bg-white/[0.035] px-4 py-3 font-16-rg leading-7 text-white outline-none transition-colors placeholder:text-white/30 focus:border-highlight/55 focus:bg-white/[0.055]"
      />
    </article>
  )
}

function FixedOverlayCard({
  overlayDraft,
  isSelected,
  onSelect,
  onChange,
}: {
  overlayDraft: FixedOverlayDraft
  isSelected: boolean
  onSelect: () => void
  onChange: (value: string[]) => void
}) {
  const overlayItems = buildFixedOverlayItems(overlayDraft)

  const handleItemChange = (itemIndex: number, value: string) => {
    const nextOverlayText = [...overlayDraft.editableOverlayText]
    nextOverlayText[itemIndex] = value
    onChange(nextOverlayText)
  }

  return (
    <article
      className={[
        'rounded-lg border bg-black/20 p-4 transition-colors',
        isSelected ? 'border-highlight/45' : 'border-white/10 hover:border-white/18',
      ].join(' ')}
      onFocus={onSelect}
      onClick={onSelect}
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-18-md text-white">고정자막</h3>
        <span className="font-14-md text-highlight/90">(고정 노출)</span>
      </div>

      <div className="mt-4 space-y-5">
        {overlayItems.length > 0 ? overlayItems.map((item, itemIndex) => (
          <div
            key={`${item.referenceText || item.editableText}-${itemIndex}`}
            className={itemIndex > 0 ? 'border-t border-white/10 pt-5' : undefined}
          >
            <div className="opacity-55">
              <p className="font-13-md text-white/50">레퍼런스 고정자막</p>
              <p className="mt-1 whitespace-pre-wrap font-15-rg leading-6 text-white">
                {item.referenceText || '레퍼런스 고정자막이 감지되지 않았습니다.'}
              </p>
            </div>
            <p className="mt-2 font-12-rg leading-5 text-white/34">
              적용 씬: {formatTargetSceneNumbers(item.targetSceneNumbers)}
            </p>
            <textarea
              value={item.editableText}
              onChange={(event) => handleItemChange(itemIndex, event.target.value)}
              rows={2}
              className="mt-3 w-full resize-y rounded-lg border border-white/14 bg-white/[0.035] px-4 py-3 font-16-rg leading-7 text-white outline-none transition-colors placeholder:text-white/30 focus:border-highlight/55 focus:bg-white/[0.055]"
            />
          </div>
        )) : (
          <div className="opacity-55">
            <p className="font-13-md text-white/50">레퍼런스 고정자막</p>
            <p className="mt-1 whitespace-pre-wrap font-15-rg leading-6 text-white">
              레퍼런스 고정자막이 감지되지 않았습니다.
            </p>
          </div>
        )}
      </div>
    </article>
  )
}

function NoteSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="rounded-lg border border-white/10 bg-black/18 p-4">
      <h3 className="font-15-md text-highlight/90">{title}</h3>
      <div className="mt-2 font-15-rg leading-6 text-white/68">{children}</div>
    </section>
  )
}

function SceneNotePanel({
  scene,
  overlayDraft,
  fixedOverlayNote,
  selectedTarget,
}: {
  scene: ReferenceTemplateSceneAdaptationDraft | null
  overlayDraft: FixedOverlayDraft | null
  fixedOverlayNote: ReferenceTemplateFixedOverlayNote | null
  selectedTarget: SelectedDraftTarget
}) {
  if (selectedTarget.type === 'overlay' && overlayDraft) {
    const sourceSpecificElements = fixedOverlayNote?.sourceSpecificElements.length
      ? fixedOverlayNote.sourceSpecificElements
      : overlayDraft.referenceOverlayText

    return (
      <>
        <NoteSection title="이 카드의 역할">
          {fixedOverlayNote?.cardRole
            || '영상 전체 또는 여러 씬에 반복 노출되는 제목형 문구를 한 번에 수정하는 카드입니다.'}
        </NoteSection>

        <NoteSection title="수정 기준">
          {fixedOverlayNote?.editingGuidance
            || '씬별 대사와 달리 상황 설명, 시리즈 제목, 고정 훅처럼 영상 전반에 유지될 문장으로 바꿔주세요.'}
        </NoteSection>

        <NoteSection title="바꿔야 할 원본 요소">
          {sourceSpecificElements.length > 0 ? (
            <ul className="space-y-1">
              {sourceSpecificElements.map((overlay) => (
                <li key={overlay}>- {overlay}</li>
              ))}
            </ul>
          ) : (
            '원본 고정자막 문구가 별도로 감지되지 않았습니다.'
          )}
        </NoteSection>
      </>
    )
  }

  if (!scene) {
    return (
      <div className="rounded-lg border border-dashed border-white/15 px-5 py-8 text-center">
        <p className="font-16-md text-white">선택된 씬이 없습니다.</p>
        <p className="mt-2 font-14-rg leading-5 text-white/50">
          preparation이 완료되면 씬별 각색 노트가 표시됩니다.
        </p>
      </div>
    )
  }

  const sourceElements = scene.note.sourceSpecificElements

  return (
    <>
      <NoteSection title="이 씬의 역할">
        {scene.note.sceneRole || scene.sceneCore || '레퍼런스 흐름 안에서 이 씬이 맡는 역할을 정리 중입니다.'}
      </NoteSection>

      <NoteSection title="레퍼런스가 사용한 장치">
        {scene.note.referenceDevice || '원본 영상이 이 장면에서 사용한 장치를 분석 중입니다.'}
      </NoteSection>

      <NoteSection title="내 영상에 적용할 때">
        {scene.note.adaptationGuidance || '내 영상 소재에 맞게 이 장면을 어떻게 바꿀지 정리 중입니다.'}
      </NoteSection>

      <NoteSection title="바꿔야 할 원본 요소">
        {sourceElements.length > 0 ? (
          <ul className="space-y-1">
            {sourceElements.map((element) => (
              <li key={element}>- {element}</li>
            ))}
          </ul>
        ) : (
          '원본 영상에만 묶인 고유 요소가 감지되지 않았습니다.'
        )}
      </NoteSection>
    </>
  )
}

export function ReferenceTemplateWorkspace({
  draft,
  sceneTranscripts,
  errorMessage,
  isLoading = false,
  feedbackUrl,
  onStartOver,
  onSceneScriptChange,
  onSceneOverlayTextChange,
}: {
  draft: ReferenceTemplateDraft | null
  sceneTranscripts?: SceneTranscriptsResult | null
  errorMessage: string | null
  isLoading?: boolean
  feedbackUrl: string | null
  onStartOver: () => void
  onSceneScriptChange: (sceneNumber: number, value: string) => void
  onSceneOverlayTextChange: (sceneNumber: number, value: string[]) => void
}) {
  const [selectedTarget, setSelectedTarget] = useState<SelectedDraftTarget>({ type: 'scene', sceneNumber: 0 })
  const scenes = draft?.sceneAdaptationDrafts ?? []
  const overlayDraft = useMemo(
    () => buildFixedOverlayDraft(scenes, sceneTranscripts ?? null),
    [scenes, sceneTranscripts]
  )
  const selectedScene = useMemo(
    () => {
      if (selectedTarget.type === 'overlay') return resolveInitialScene(scenes, null)
      return resolveInitialScene(scenes, selectedTarget.sceneNumber)
    },
    [scenes, selectedTarget]
  )
  const isFailed = draft?.selectedCreationMode === 'reference_template' && draft.status === 'failed'
  const isOverlaySelected = selectedTarget.type === 'overlay'

  return (
    <section className="mx-6 mb-16">
      {isFailed ? (
        <PageErrorState
          title="레퍼런스 템플릿을 준비하지 못했어요"
          description={errorMessage ?? '서버에서 내부 재시도 후에도 준비 작업이 실패했습니다.'}
          detail="처음부터 다시 시작하거나 같은 문제가 반복되면 버그를 신고해주세요."
          icon={FileWarning}
          className="min-h-[520px] rounded-lg border border-white/12 bg-white/6"
          actions={[
            { label: '처음부터 다시 시작', onClick: onStartOver },
            ...(feedbackUrl
              ? [{ label: '버그 신고하기', href: feedbackUrl, external: true, variant: 'secondary' as const }]
              : []),
          ]}
        />
      ) : null}

      {isFailed ? null : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(480px,1.12fr)_minmax(320px,0.88fr)]">
          <div className={PANEL_CLASSNAME}>
            <div className="mb-5 shrink-0">
              <p className="font-16-md text-highlight">씬별 대사 각색</p>
              <h2 className="mt-1 font-24-md text-white">레퍼런스 구조를 내 영상 대사로 바꾸기</h2>
            </div>

            <PersistentScrollArea>
              {isLoading ? (
                <ReferenceTemplateLoadingState />
              ) : scenes.length > 0 ? (
                <>
                  {overlayDraft ? (
                    <FixedOverlayCard
                      overlayDraft={overlayDraft}
                      isSelected={isOverlaySelected}
                      onSelect={() => setSelectedTarget({ type: 'overlay' })}
                      onChange={(value) => {
                        overlayDraft.targetSceneNumbers.forEach((sceneNumber) => {
                          onSceneOverlayTextChange(sceneNumber, value)
                        })
                      }}
                    />
                  ) : null}
                  {scenes.map((scene) => (
                    <SceneCard
                      key={sceneKey(scene)}
                      scene={scene}
                      isSelected={!isOverlaySelected && selectedScene?.sceneNumber === scene.sceneNumber}
                      onSelect={() => setSelectedTarget({ type: 'scene', sceneNumber: scene.sceneNumber })}
                      onChange={(value) => onSceneScriptChange(scene.sceneNumber, value)}
                    />
                  ))}
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-white/15 px-5 py-10 text-center">
                  <p className="font-16-md text-white">표시할 씬 각색 정보가 아직 없습니다.</p>
                  <p className="mt-2 font-14-rg leading-5 text-white/50">
                    preparation이 완료되면 씬 핵심, 레퍼런스 대사, 각색 노트가 여기에 표시됩니다.
                  </p>
                </div>
              )}
            </PersistentScrollArea>
          </div>

          <div className={PANEL_CLASSNAME}>
            <div className="mb-5 shrink-0">
              <p className="font-16-md text-highlight">Note</p>
              <h2 className="mt-1 font-24-md text-white">이 씬을 어떻게 활용할지 확인</h2>
            </div>

            <PersistentScrollArea>
              {isLoading ? (
                <ReferenceTemplateLoadingState />
              ) : (
                <SceneNotePanel
                  scene={selectedScene}
                  overlayDraft={overlayDraft}
                  fixedOverlayNote={draft?.result?.fixedOverlayNote ?? null}
                  selectedTarget={selectedTarget}
                />
              )}
            </PersistentScrollArea>
          </div>
        </div>
      )}
    </section>
  )
}

function ReferenceTemplateLoadingState() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="rounded-lg border border-white/10 bg-white/8 p-4"
        >
          <div className="h-4 w-24 animate-pulse rounded bg-white/16" />
          <div className="mt-4 h-3 w-full animate-pulse rounded bg-white/10" />
          <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-white/10" />
          <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-white/10" />
        </div>
      ))}
    </div>
  )
}
