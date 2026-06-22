'use client'

import { useEffect, useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'
import type { ShootingSceneViewModel } from '@/features/shootingGuide/types/viewModel'
import { SceneContentItem } from './SceneContentItem'

function SceneCardHeader({
  sceneLabel,
  durationLabel,
}: {
  sceneLabel: string
  durationLabel: string
}) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-white/20">
      <span className="font-medium text-white bg-white/10 rounded-lg px-6 py-4" style={{ fontSize: 'clamp(14px, 0.9vw, 16px)' }}>
        {sceneLabel}&nbsp;&nbsp;({durationLabel})
      </span>
    </div>
  )
}

interface SceneCardProps {
  scene: ShootingSceneViewModel
  onScriptChange?: (sceneKey: string, script: string, fixedOverlayLines: string[]) => void
}

function getSceneScript(scene: ShootingSceneViewModel) {
  return scene.audioScriptItems
    .flatMap((item) => item.lines)
    .join('\n')
    .trim()
}

function getSceneFixedOverlayText(scene: ShootingSceneViewModel) {
  return scene.fixedOverlayItems
    .flatMap((item) => item.lines)
    .join('\n')
    .trim()
}

function splitFixedOverlayText(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function SceneCard({ scene, onScriptChange }: SceneCardProps) {
  const script = getSceneScript(scene)
  const fixedOverlayText = getSceneFixedOverlayText(scene)
  const hasFixedOverlay = scene.fixedOverlayItems.length > 0
  const [isEditingScript, setIsEditingScript] = useState(false)
  const [draftScript, setDraftScript] = useState(script)
  const [draftFixedOverlayText, setDraftFixedOverlayText] = useState(fixedOverlayText)

  useEffect(() => {
    if (!isEditingScript) {
      setDraftScript(script)
      setDraftFixedOverlayText(fixedOverlayText)
    }
  }, [fixedOverlayText, isEditingScript, script])

  const handleSaveScript = () => {
    const nextScript = draftScript.trim()
    if (nextScript) {
      onScriptChange?.(scene.sceneKey, nextScript, splitFixedOverlayText(draftFixedOverlayText))
    }
    setIsEditingScript(false)
  }

  const handleCancelScript = () => {
    setDraftScript(script)
    setDraftFixedOverlayText(fixedOverlayText)
    setIsEditingScript(false)
  }

  return (
    <div className="border border-white/40 rounded-xl overflow-hidden mb-6">
      <SceneCardHeader
        sceneLabel={scene.sceneLabel}
        durationLabel={scene.durationLabel}
      />
      <div className="flex">
        <div className="w-3/5 p-6 space-y-10">
          <SceneContentItem
            title="AI 추천 촬영가이드"
            items={scene.visualGuideItems}
            columns={2}
            fullWidthLabels={['필수 노출']}
          />
          <div className="h-px bg-white/20" />
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="tracking-[-0.04em] text-white/60" style={{ fontSize: 'clamp(16px, 1.04vw, 20px)' }}>
                AI 추천 스크립트
              </p>
              {onScriptChange ? (
                <div className="flex shrink-0 items-center gap-2">
                  {isEditingScript ? (
                    <>
                      <button
                        type="button"
                        onClick={handleSaveScript}
                        disabled={!draftScript.trim()}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-highlight/40 bg-highlight/10 text-highlight transition-colors hover:bg-highlight/20 disabled:cursor-not-allowed disabled:opacity-45"
                        aria-label="스크립트 저장"
                      >
                        <Check className="size-4" strokeWidth={1.8} aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelScript}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-white/12 bg-white/8 text-white/65 transition-colors hover:border-white/24 hover:text-white"
                        aria-label="스크립트 수정 취소"
                      >
                        <X className="size-4" strokeWidth={1.8} aria-hidden />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditingScript(true)}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-white/12 bg-white/8 text-white/65 transition-colors hover:border-highlight/45 hover:text-highlight"
                      aria-label="스크립트 수정"
                    >
                      <Pencil className="size-4" strokeWidth={1.8} aria-hidden />
                    </button>
                  )}
                </div>
              ) : null}
            </div>
            {isEditingScript ? (
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-highlight tracking-[-0.04em] leading-[1.6]" style={{ fontSize: 'clamp(14px, 0.9vw, 16px)' }}>
                    스크립트
                  </p>
                  <textarea
                    value={draftScript}
                    onChange={(event) => setDraftScript(event.target.value)}
                    rows={Math.max(3, Math.min(8, draftScript.split('\n').length + 1))}
                    className="min-h-[108px] w-full resize-y rounded-lg border border-highlight/35 bg-black/25 px-4 py-3 text-white outline-none transition-colors placeholder:text-white/35 focus:border-highlight/70"
                    style={{ fontSize: 'clamp(14px, 0.9vw, 16px)', lineHeight: 1.7 }}
                    aria-label="AI 추천 스크립트"
                  />
                </div>
                {hasFixedOverlay ? (
                  <div>
                    <p className="mb-2 text-highlight tracking-[-0.04em] leading-[1.6]" style={{ fontSize: 'clamp(14px, 0.9vw, 16px)' }}>
                      고정자막
                    </p>
                    <textarea
                      value={draftFixedOverlayText}
                      onChange={(event) => setDraftFixedOverlayText(event.target.value)}
                      rows={Math.max(2, Math.min(6, draftFixedOverlayText.split('\n').length + 1))}
                      className="min-h-[82px] w-full resize-y rounded-lg border border-highlight/35 bg-black/25 px-4 py-3 text-white outline-none transition-colors placeholder:text-white/35 focus:border-highlight/70"
                      style={{ fontSize: 'clamp(14px, 0.9vw, 16px)', lineHeight: 1.7 }}
                      aria-label="고정자막"
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-5">
                <SceneContentItem title="" items={scene.audioScriptItems} />
                <SceneContentItem title="" items={scene.fixedOverlayItems} />
              </div>
            )}
          </div>
        </div>
        <div className="w-2/5 p-6 bg-white/20">
          <SceneContentItem title="AI 촬영감독 코멘트" items={scene.planningBasisItems} />
        </div>
      </div>
    </div>
  )
}
