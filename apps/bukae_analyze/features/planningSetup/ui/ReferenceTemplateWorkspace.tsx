'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { FileWarning } from 'lucide-react'
import { PageErrorState } from '@/components/errors/PageErrorState'
import type { ReferenceTemplateSceneAdaptationDraft } from '@/lib/types/domain'
import type { ReferenceTemplateDraft } from '@/lib/storage/referenceTemplateStorage'

const SCROLL_AREA_CLASSNAME = 'h-full space-y-4 overflow-y-scroll pr-6 [scrollbar-color:rgba(255,255,255,0.45)_rgba(255,255,255,0.12)] [scrollbar-gutter:stable] [scrollbar-width:auto] [&::-webkit-scrollbar]:block [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-white/45 [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/12'
const PANEL_CLASSNAME = 'flex h-[calc(100vh-260px)] min-h-[520px] min-w-0 flex-col overflow-hidden rounded-lg border border-white/12 bg-white/6 p-5'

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

function SceneNotePanel({ scene }: { scene: ReferenceTemplateSceneAdaptationDraft | null }) {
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
  const avoidSpecifics = scene.visualReference.avoidCopyingSpecifics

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

      <NoteSection title="촬영 참고">
        <div className="space-y-2">
          {scene.visualReference.visualRole ? <p>{scene.visualReference.visualRole}</p> : null}
          {scene.visualReference.subjectFocus ? <p>피사체: {scene.visualReference.subjectFocus}</p> : null}
          {scene.visualReference.shotComposition ? <p>구도: {scene.visualReference.shotComposition}</p> : null}
          {scene.visualReference.cameraDistance ? <p>거리: {scene.visualReference.cameraDistance}</p> : null}
          {scene.visualReference.cameraMovement ? <p>움직임: {scene.visualReference.cameraMovement}</p> : null}
          {scene.visualReference.keyAction ? <p>행동: {scene.visualReference.keyAction}</p> : null}
          {scene.visualReference.pacingNote ? <p>리듬: {scene.visualReference.pacingNote}</p> : null}
          {avoidSpecifics.length > 0 ? (
            <div>
              <p className="font-15-md text-white/72">그대로 복사하지 않을 요소</p>
              <ul className="mt-1 space-y-1">
                {avoidSpecifics.map((element) => (
                  <li key={element}>- {element}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </NoteSection>
    </>
  )
}

export function ReferenceTemplateWorkspace({
  draft,
  errorMessage,
  isLoading = false,
  feedbackUrl,
  onStartOver,
  onSceneScriptChange,
}: {
  draft: ReferenceTemplateDraft | null
  errorMessage: string | null
  isLoading?: boolean
  feedbackUrl: string | null
  onStartOver: () => void
  onSceneScriptChange: (sceneNumber: number, value: string) => void
}) {
  const [selectedSceneNumber, setSelectedSceneNumber] = useState<number | null>(null)
  const scenes = draft?.sceneAdaptationDrafts ?? []
  const selectedScene = useMemo(
    () => resolveInitialScene(scenes, selectedSceneNumber),
    [scenes, selectedSceneNumber]
  )
  const isFailed = draft?.selectedCreationMode === 'reference_template' && draft.status === 'failed'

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
              ) : scenes.length > 0 ? scenes.map((scene) => (
                <SceneCard
                  key={sceneKey(scene)}
                  scene={scene}
                  isSelected={selectedScene?.sceneNumber === scene.sceneNumber}
                  onSelect={() => setSelectedSceneNumber(scene.sceneNumber)}
                  onChange={(value) => onSceneScriptChange(scene.sceneNumber, value)}
                />
              )) : (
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
                <SceneNotePanel scene={selectedScene} />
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
